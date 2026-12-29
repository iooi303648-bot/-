// 우리 반 알림판 — 교실 화면에 할 말을 크게 띄워 두는 윈도우 프로그램
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Globalization;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

[assembly: AssemblyTitle("우리 반 알림판")]
[assembly: AssemblyProduct("우리 반 알림판")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Program
{
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [STAThread]
    static void Main()
    {
        AppDomain.CurrentDomain.AssemblyResolve += (o, e) => e.Name.StartsWith("QRCoder") ? Assembly.Load(Art.Resource("QRCoder.dll")) : null;
        bool first;
        using (var one = new Mutex(true, "uriban-notice-board" + Environment.GetEnvironmentVariable("NOTICE_DIR"), out first))
        {
            if (!first) { MessageBox.Show("알림판이 이미 켜져 있어요.", "우리 반 알림판"); return; }
            try { SetProcessDPIAware(); } catch { }
            try { ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12; } catch { }
            Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
            Art.LoadFonts();
            Application.Run(new Board());
        }
    }
}

// 마지막 글, 배경, 휴대폰 열쇠를 이 컴퓨터에 저장해요
class Settings
{
    public string Key = "", Text = "", Screen = ""; public int Theme; public long Last;
    public static string Folder { get { return Environment.GetEnvironmentVariable("NOTICE_DIR") ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "우리반알림판"); } }
    static string File0 { get { return Path.Combine(Folder, "settings.txt"); } }
    public static Settings Load()
    {
        var s = new Settings();
        try
        {
            foreach (var l in File.ReadAllLines(File0, Encoding.UTF8))
            {
                int i = l.IndexOf('='); if (i < 0) continue; string v = l.Substring(i + 1);
                switch (l.Substring(0, i))
                {
                    case "key": s.Key = v; break;
                    case "text": s.Text = Encoding.UTF8.GetString(Convert.FromBase64String(v)); break;
                    case "theme": int.TryParse(v, out s.Theme); break;
                    case "last": long.TryParse(v, out s.Last); break;
                    case "screen": s.Screen = v; break;
                }
            }
        }
        catch { }
        if (s.Theme < 0 || s.Theme >= Art.Names.Length) s.Theme = 0;
        if (s.Key.Length != 22) { s.Key = Secure.NewKey(); s.Last = 0; s.Save(); }
        return s;
    }
    public void Save()
    {
        try
        {
            Directory.CreateDirectory(Path.GetDirectoryName(File0));
            File.WriteAllLines(File0, new[] { "key=" + Key, "text=" + Convert.ToBase64String(Encoding.UTF8.GetBytes(Text)), "theme=" + Theme, "last=" + Last, "screen=" + Screen }, Encoding.UTF8);
        }
        catch { }
    }
}

class Board : Form
{
    [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint f);
    readonly Settings set = Settings.Load(); readonly Link link = new Link();
    readonly System.Windows.Forms.Timer clock = new System.Windows.Forms.Timer { Interval = 500 };
    Bitmap back; string backKey = "", minute = ""; bool full, bar, hidden; DateTime moved = DateTime.UtcNow; Point lastMouse; int hot = -1; bool dialog;
    readonly List<KeyValuePair<RectangleF, Action>> spots = new List<KeyValuePair<RectangleF, Action>>();

    public Board()
    {
        Text = "우리 반 알림판"; DoubleBuffered = true; KeyPreview = true; BackColor = Color.FromArgb(31, 86, 66);
        MinimumSize = new Size(640, 400); StartPosition = FormStartPosition.Manual;
        try { Icon = new Icon(new MemoryStream(Art.Resource("app.ico"))); } catch { }
        foreach (var s in Screen.AllScreens) if (s.DeviceName == set.Screen) Bounds = s.WorkingArea;
        clock.Tick += (o, e) => Tick(); clock.Start();
        link.Arrived = (t, at) => Later(() => { set.Text = t; set.Last = at; set.Save(); Invalidate(); });
        link.Changed = ok => Later(Invalidate);
    }
    void Later(Action a) { try { if (IsHandleCreated && !IsDisposed) BeginInvoke(a); } catch { } }
    protected override void OnLoad(EventArgs e) { base.OnLoad(e); Full(true); link.Start(set.Key, set.Last, set.Text); bar = true; }
    protected override void OnFormClosed(FormClosedEventArgs e) { link.Stop(); try { SetThreadExecutionState(0x80000000); } catch { } base.OnFormClosed(e); }

    void Full(bool on)
    {
        var s = Screen.FromControl(this);
        SuspendLayout();
        if (on) { WindowState = FormWindowState.Normal; FormBorderStyle = FormBorderStyle.None; Bounds = s.Bounds; }
        else { FormBorderStyle = FormBorderStyle.Sizable; var a = s.WorkingArea; Bounds = new Rectangle(a.X + a.Width / 6, a.Y + a.Height / 6, a.Width * 2 / 3, a.Height * 2 / 3); }
        full = on; ResumeLayout(); Invalidate();
    }
    void NextScreen()
    {
        var all = Screen.AllScreens; int i = Array.FindIndex(all, s => s.DeviceName == Screen.FromControl(this).DeviceName);
        var next = all[(i + 1) % all.Length]; Bounds = next.Bounds; set.Screen = next.DeviceName; set.Save(); Full(true);
    }
    void Tick()
    {
        string m = DateTime.Now.ToString("yyyyMMddHHmm");
        if (m != minute)
        {
            minute = m; Invalidate();
            try { SetThreadExecutionState(0x80000003); } catch { }      // 켜 놓은 동안 화면이 꺼지지 않게
        }
        if (bar && !dialog && (DateTime.UtcNow - moved).TotalSeconds > 4) { bar = false; hot = -1; if (full && !hidden) { Cursor.Hide(); hidden = true; } Invalidate(); }
    }
    void ShowBar() { moved = DateTime.UtcNow; if (hidden) { Cursor.Show(); hidden = false; } if (!bar) { bar = true; Invalidate(); } }

    protected override void OnMouseMove(MouseEventArgs e)
    {
        base.OnMouseMove(e);
        if (e.Location == lastMouse) return;
        lastMouse = e.Location; ShowBar();
        int h = spots.FindIndex(s => s.Key.Contains(e.Location));
        if (h != hot) { hot = h; Cursor = h >= 0 ? Cursors.Hand : Cursors.Default; Invalidate(); }
    }
    protected override void OnMouseClick(MouseEventArgs e)
    {
        base.OnMouseClick(e);
        if (!bar) { ShowBar(); return; }
        moved = DateTime.UtcNow;
        foreach (var s in spots.ToArray()) if (s.Key.Contains(e.Location)) { s.Value(); return; }
    }
    protected override void OnMouseDoubleClick(MouseEventArgs e) { base.OnMouseDoubleClick(e); if (!spots.Exists(s => s.Key.Contains(e.Location))) Write(); }
    protected override void OnKeyDown(KeyEventArgs e)
    {
        base.OnKeyDown(e);
        if (e.KeyCode == Keys.F11) Full(!full); else if (e.KeyCode == Keys.Escape && full) Full(false); else if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; Write(); }
        ShowBar();
    }
    protected override void OnResize(EventArgs e) { base.OnResize(e); Invalidate(); }

    void Ask(Form f, Action<Form> done) { dialog = true; ShowBar(); using (f) if (f.ShowDialog(this) == DialogResult.OK) done(f); dialog = false; ShowBar(); Invalidate(); }
    void Say(string t) { set.Text = t; set.Save(); link.SetShown(t); Invalidate(); }
    void Write() { Ask(new WriteForm(set.Text), f => Say(((WriteForm)f).Result)); }
    void Phone() { Ask(new PhoneForm(set, () => { set.Key = Secure.NewKey(); set.Last = 0; set.Save(); link.SetKey(set.Key); }), f => { }); }

    protected override void OnPaintBackground(PaintEventArgs e) { }
    protected override void OnPaint(PaintEventArgs e)
    {
        var g = e.Graphics; int w = ClientSize.Width, h = ClientSize.Height;
        if (w < 10 || h < 10) return;
        string k = set.Theme + "/" + w + "/" + h;
        if (k != backKey) { if (back != null) back.Dispose(); back = Art.Back(set.Theme, w, h); backKey = k; }
        g.DrawImageUnscaled(back, 0, 0);
        g.SmoothingMode = SmoothingMode.AntiAlias; g.TextRenderingHint = TextRenderingHint.AntiAlias;
        var body = Art.Body(set.Theme, w, h);
        // 날짜와 시각
        var now = DateTime.Now; var ko = new CultureInfo("ko-KR");
        string date = now.ToString("M월 d일 ", ko) + "일월화수목금토"[(int)now.DayOfWeek] + "요일";
        string time = (now.Hour < 12 ? "오전 " : "오후 ") + (now.Hour % 12 == 0 ? 12 : now.Hour % 12) + ":" + now.Minute.ToString("00");
        float cs = Math.Min(h * .085f, w * .05f), cy = h * .068f; Color soft = Art.Soft(set.Theme);
        Art.Text(g, date, cs, soft, body.X, cy);
        Art.Text(g, time, cs, soft, body.Right - Art.Width(g, time, cs), cy);
        // 할 말
        bool empty = set.Text.Trim() == "";
        if (!empty) Art.Say(g, set.Text, body, Art.Ink(set.Theme));
        else if (bar) Art.Say(g, "아래 글 쓰기를 누르거나\n휴대폰으로 글을 보내 주세요", new RectangleF(body.X, body.Y + body.Height * .25f, body.Width, body.Height * .5f), Color.FromArgb(190, Art.Ink(set.Theme)));
        spots.Clear();
        if (bar) Buttons(g, w, h);
    }
    void Buttons(Graphics g, int w, int h)
    {
        var list = new List<KeyValuePair<string, Action>>();
        Action<string, Action> add = (t, a) => list.Add(new KeyValuePair<string, Action>(t, a));
        add("글 쓰기", Write);
        if (set.Text.Trim() != "") add("글 지우기", () => Say(""));
        add("배경: " + Art.Names[set.Theme], () => { set.Theme = (set.Theme + 1) % Art.Names.Length; set.Save(); Invalidate(); });
        add("휴대폰 연결", Phone);
        if (Screen.AllScreens.Length > 1) add("다른 화면으로", NextScreen);
        add(full ? "창으로 보기" : "전체 화면", () => Full(!full));
        add("끝내기", Close);
        float px = Math.Max(16, Math.Min(h * .032f, w * .021f)), bh = px * 2.35f, gap = px * .55f, total = -gap;
        var ws = new List<float>(); foreach (var b in list) { float bw = Art.Width(g, b.Key, px) + px * 1.9f; ws.Add(bw); total += bw + gap; }
        float x = (w - total) / 2, y = h - bh - gap * 1.2f - h * .02f;
        string state = link.Online ? "" : "인터넷에 연결되지 않아서 휴대폰 글을 받을 수 없어요";
        if (state != "") { float sp = px * .85f, sw = Art.Width(g, state, sp); Art.Box(g, Color.FromArgb(255, 176, 32, 60), (w - sw) / 2 - sp, y - gap * 1.6f - sp * 2, sw + 2 * sp, sp * 2, sp); Art.Text(g, state, sp, Color.White, (w - sw) / 2, y - gap * 1.6f - sp * 1.55f); }
        Art.Box(g, Color.FromArgb(235, 24, 28, 44), x - gap * 1.2f, y - gap, total + gap * 2.4f, bh + gap * 2.2f, px * 1.1f);
        for (int i = 0; i < list.Count; i++)
        {
            bool main = i == 0, on = i == hot; var r = new RectangleF(x, y, ws[i], bh);
            Art.Box(g, main ? Color.FromArgb(214, 152, 20) : Color.FromArgb(150, 160, 186), x, y + px * .18f, ws[i], bh, px * .7f);
            Art.Box(g, main ? (on ? Color.FromArgb(255, 226, 120) : Color.FromArgb(255, 208, 62)) : (on ? Color.FromArgb(255, 246, 206) : Color.White), x, y, ws[i], bh, px * .7f);
            Art.Text(g, list[i].Key, px, Color.FromArgb(28, 32, 52), x + px * .95f, y + (bh - px * 1.02f) / 2);
            spots.Add(new KeyValuePair<RectangleF, Action>(r, list[i].Value)); x += ws[i] + gap;
        }
    }
}

// 창 두 개가 함께 쓰는 모양
class Sheet : Form
{
    protected readonly float K;
    protected Sheet(string title, int w, int h)
    {
        using (var g = Graphics.FromHwnd(IntPtr.Zero)) K = Math.Max(1f, g.DpiX / 96f);
        Text = title; BackColor = Color.White; ForeColor = Color.FromArgb(28, 32, 52); ClientSize = new Size(P(w), P(h));
        FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = MinimizeBox = ShowInTaskbar = false; StartPosition = FormStartPosition.CenterParent; Font = Art.Plain(17 * K);
    }
    protected int P(int v) { return (int)Math.Round(v * K); }
    protected Label Say(string t, int x, int y, int w, int h, float px) { var l = new Label { Text = t, Left = P(x), Top = P(y), Width = P(w), Height = P(h), Font = Art.Plain(px * K) }; Controls.Add(l); return l; }
    protected Button Push(string t, int x, int y, int w, bool main, EventHandler a)
    {
        var b = new Button { Text = t, Left = P(x), Top = P(y), Width = P(w), Height = P(50), FlatStyle = FlatStyle.Flat, Cursor = Cursors.Hand, BackColor = main ? Color.FromArgb(255, 208, 62) : Color.FromArgb(236, 240, 248) };
        b.FlatAppearance.BorderSize = P(2); b.FlatAppearance.BorderColor = main ? Color.FromArgb(214, 152, 20) : Color.FromArgb(176, 186, 208);
        if (a != null) b.Click += a; Controls.Add(b); return b;
    }
}
class WriteForm : Sheet
{
    readonly TextBox box; public string Result { get { return box.Text.Trim(); } }
    public WriteForm(string text) : base("글 쓰기", 760, 440)
    {
        Say("교실 화면에 띄울 말", 28, 22, 500, 32, 21);
        box = new TextBox { Multiline = true, AcceptsReturn = true, MaxLength = 500, ScrollBars = ScrollBars.Vertical, Left = P(28), Top = P(62), Width = P(704), Height = P(290), Font = Art.Plain(30 * K), BorderStyle = BorderStyle.FixedSingle, Text = text.Replace("\r", "").Replace("\n", "\r\n") };
        Controls.Add(box);
        box.KeyDown += (o, e) => { if (e.Control && e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; DialogResult = DialogResult.OK; } else if (e.Control && e.KeyCode == Keys.A) { e.SuppressKeyPress = true; box.SelectAll(); } };
        Push("띄우기", 572, 368, 160, true, null).DialogResult = DialogResult.OK;
        var c = Push("취소", 440, 368, 120, false, null); c.DialogResult = DialogResult.Cancel; CancelButton = c;
        Shown += (o, e) => { box.Focus(); box.SelectAll(); };
    }
}
class PhoneForm : Sheet
{
    static readonly string Page = Environment.GetEnvironmentVariable("NOTICE_PAGE") ?? "https://iooi303648-bot.github.io/-/class-board/";
    readonly PictureBox pic; readonly Settings set;
    public PhoneForm(Settings s, Action renew) : base("휴대폰 연결", 760, 440)
    {
        set = s;
        pic = new PictureBox { Left = P(28), Top = P(28), Width = P(330), Height = P(330), SizeMode = PictureBoxSizeMode.Zoom, BackColor = Color.White }; Controls.Add(pic); Draw();
        Say("선생님 휴대폰 카메라로\nQR을 찍어 주세요", 388, 34, 350, 72, 23);
        Say("열린 화면에서 글을 써서 보내면\n교실 화면에 바로 떠요.\n\n학생이 이 QR을 찍으면 학생도 글을\n보낼 수 있어요. 학생이 없을 때 여세요.\n\n학생이 찍었다면 [QR 새로 만들기]를\n누르세요. 예전 QR은 못 쓰게 돼요.", 388, 118, 356, 230, 17);
        Push("QR 새로 만들기", 388, 368, 190, false, (o, e) => { if (MessageBox.Show(this, "QR을 새로 만들까요?\n선생님 휴대폰도 새 QR을 다시 찍어야 해요.", "휴대폰 연결", MessageBoxButtons.YesNo) == DialogResult.Yes) { renew(); Draw(); } });
        var c = Push("닫기", 592, 368, 140, true, null); c.DialogResult = DialogResult.Cancel; CancelButton = c;
    }
    void Draw()
    {
        using (var gen = new QRCoder.QRCodeGenerator())
        using (var data = gen.CreateQrCode(Page + "#" + set.Key, QRCoder.QRCodeGenerator.ECCLevel.M))
        {
            var m = data.ModuleMatrix; int n = m.Count, z = 10; var b = new Bitmap(n * z, n * z);
            using (var g = Graphics.FromImage(b)) { g.Clear(Color.White); for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) if (m[y][x]) g.FillRectangle(Brushes.Black, x * z, y * z, z, z); }
            pic.Image = b;
        }
    }
}
