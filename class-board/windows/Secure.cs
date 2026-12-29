// 휴대폰과 주고받는 글을 잠그고 여는 부분. QR 속 열쇠를 아는 기기만 읽고 쓸 수 있어요.
using System;
using System.Collections.Generic;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Web.Script.Serialization;

static class Secure
{
    public static string NewKey()
    {
        var b = new byte[16];
        using (var r = new RNGCryptoServiceProvider()) r.GetBytes(b);
        return ToUrl(b);
    }
    static string ToUrl(byte[] b) { return Convert.ToBase64String(b).TrimEnd('=').Replace('+', '-').Replace('/', '_'); }
    static byte[] FromUrl(string s) { s = s.Replace('-', '+').Replace('_', '/'); return Convert.FromBase64String(s + new string('=', (4 - s.Length % 4) % 4)); }
    static byte[] Part(string key, string use) { using (var h = SHA256.Create()) return h.ComputeHash(Encoding.UTF8.GetBytes(use + ":" + key)); }
    // 저장 위치 이름. 이 이름만 보고는 열쇠를 알 수 없어요.
    public static string Place(string key) { return "nb-" + BitConverter.ToString(Part(key, "place")).Replace("-", "").ToLowerInvariant().Substring(0, 32); }
    static Aes MakeAes(string key) { var a = Aes.Create(); a.Mode = CipherMode.CBC; a.Padding = PaddingMode.PKCS7; a.Key = Part(key, "lock"); return a; }

    public static string Lock(string key, Dictionary<string, object> data)
    {
        byte[] plain = Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(data));
        using (var a = MakeAes(key))
        {
            a.GenerateIV();
            byte[] body;
            using (var e = a.CreateEncryptor()) body = e.TransformFinalBlock(plain, 0, plain.Length);
            var m = new MemoryStream();
            m.Write(a.IV, 0, 16); m.Write(body, 0, body.Length);
            byte[] sign;
            using (var h = new HMACSHA256(Part(key, "sign"))) sign = h.ComputeHash(m.ToArray());
            m.Write(sign, 0, 32);
            return ToUrl(m.ToArray());
        }
    }
    // 열쇠가 다르거나 누가 고친 글이면 null
    public static Dictionary<string, object> Open(string key, string text)
    {
        try
        {
            byte[] all = FromUrl(text);
            if (all.Length < 64) return null;
            int n = all.Length - 32;
            byte[] sign;
            using (var h = new HMACSHA256(Part(key, "sign"))) sign = h.ComputeHash(all, 0, n);
            int diff = 0;
            for (int i = 0; i < 32; i++) diff |= sign[i] ^ all[n + i];
            if (diff != 0) return null;
            using (var a = MakeAes(key))
            {
                var iv = new byte[16]; Array.Copy(all, iv, 16); a.IV = iv;
                using (var d = a.CreateDecryptor())
                    return new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(Encoding.UTF8.GetString(d.TransformFinalBlock(all, 16, n - 16)));
            }
        }
        catch { return null; }
    }
}
