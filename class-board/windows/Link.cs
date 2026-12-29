// 휴대폰이 보낸 글을 인터넷에서 받아오는 부분
using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

class Link
{
    static readonly string Db = Environment.GetEnvironmentVariable("NOTICE_DB") ?? "https://davinchcode-d6858-default-rtdb.asia-southeast1.firebasedatabase.app";
    public Action<string, long> Arrived;     // 새 글 (다른 스레드에서 불러요)
    public Action<bool> Changed;             // 인터넷 연결 상태
    readonly object gate = new object();
    readonly AutoResetEvent wake = new AutoResetEvent(false);
    string key, shown = ""; long last; bool dirty = true, stop, online;
    public bool Online { get { return online; } }

    public void Start(string k, long lastTime, string text)
    {
        lock (gate) { key = k; last = lastTime; shown = text; }
        new Thread(Loop) { IsBackground = true }.Start();
    }
    public void SetKey(string k) { lock (gate) { key = k; last = 0; dirty = true; } wake.Set(); }
    public void SetShown(string text) { lock (gate) { shown = text; dirty = true; } wake.Set(); }
    public void Stop() { stop = true; wake.Set(); }

    static string Call(string method, string path, string body)
    {
        var r = (HttpWebRequest)WebRequest.Create(Db + "/rooms/" + path + ".json");
        r.Method = method; r.Timeout = 8000; r.ReadWriteTimeout = 8000; r.KeepAlive = true;
        r.CachePolicy = new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.NoCacheNoStore);
        if (body != null)
        {
            byte[] b = Encoding.UTF8.GetBytes(body);
            r.ContentType = "application/json"; r.ContentLength = b.Length;
            using (var s = r.GetRequestStream()) s.Write(b, 0, b.Length);
        }
        using (var a = r.GetResponse())
        using (var s = new StreamReader(a.GetResponseStream(), Encoding.UTF8)) return s.ReadToEnd();
    }
    static long Now() { return (long)(DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalMilliseconds; }

    void Loop()
    {
        var js = new JavaScriptSerializer();
        DateTime told = DateTime.MinValue;
        while (!stop)
        {
            string k, text; long seen; bool tell;
            lock (gate) k = key;
            bool ok = true;
            try
            {
                string got = Call("GET", Secure.Place(k), null).Trim();
                var raw = got == "null" ? null : js.Deserialize<Dictionary<string, object>>(got);
                object s;
                if (raw != null && raw.TryGetValue("s", out s) && s is string)
                {
                    var m = Secure.Open(k, (string)s);
                    if (m != null && (string)m["k"] == "say")
                    {
                        long t = Convert.ToInt64(m["t"]); bool fresh = false;
                        string say = Convert.ToString(m["text"]);
                        if (say.Length > 600) say = say.Substring(0, 600);
                        lock (gate) if (k == key && t > last) { last = t; shown = say; dirty = fresh = true; }
                        if (fresh && Arrived != null) Arrived(say, t);
                    }
                }
                // 휴대폰에 "화면에 떴어요"를 알려 주고, 켜져 있다는 신호를 20초마다 남겨요
                lock (gate) { tell = dirty || (DateTime.UtcNow - told).TotalSeconds > 20; text = shown; seen = last; dirty = false; }
                if (tell && k == key)
                {
                    try
                    {
                        string sealedText = Secure.Lock(k, new Dictionary<string, object> { { "k", "seen" }, { "seen", seen }, { "text", text }, { "at", Now() } });
                        Call("PUT", Secure.Place(k) + "-a", js.Serialize(new Dictionary<string, object> { { "s", sealedText }, { "t", Now() } }));
                        told = DateTime.UtcNow;
                    }
                    catch { lock (gate) dirty = true; throw; }
                }
            }
            catch { ok = false; }
            if (ok != online) { online = ok; if (Changed != null) Changed(ok); }
            wake.WaitOne(ok ? 1500 : 4000);
        }
    }
}
