// 알림판 그림: 배경 세 가지와 글씨 크기 맞추기
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Reflection;

static class Art
{
    public static readonly string[] Names = { "초록 칠판", "공책", "밤하늘" };
    static FontFamily plain; static Glyphs jua;

    public static byte[] Resource(string name)
    {
        using (var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name)) { var m = new MemoryStream(); s.CopyTo(m); return m.ToArray(); }
    }
    public static void LoadFonts()
    {
        foreach (var n in new[] { "Malgun Gothic", "Noto Sans CJK KR" }) if (plain == null) try { plain = new FontFamily(n); } catch { }
        if (plain == null) plain = FontFamily.GenericSansSerif;
        jua = new Glyphs(Resource("Jua.ttf"));
    }
    // 둥근 글꼴에 없는 글자(그림 글자, 한자)가 있는 낱말만 윈도우 글꼴로
    static Font Other(float px) { return new Font(plain, px * 0.92f, FontStyle.Bold, GraphicsUnit.Pixel); }
    public static Font Plain(float px) { return new Font(plain, px, FontStyle.Bold, GraphicsUnit.Pixel); }
    static readonly StringFormat Tight = new StringFormat(StringFormat.GenericTypographic) { FormatFlags = StringFormatFlags.MeasureTrailingSpaces | StringFormatFlags.NoWrap | StringFormatFlags.NoClip };
    static bool Round(string t) { return jua.Has(t); }
    public static float Width(Graphics g, string t, float px)
    {
        if (t.Length == 0) return 0; if (Round(t)) return jua.Width(t) * px;
        using (var f = Other(100)) return g.MeasureString(t, f, PointF.Empty, Tight).Width * px / 100;
    }
    public static void Text(Graphics g, string t, float px, Color c, float x, float y)
    {
        if (t.Length == 0) return;
        using (var b = new SolidBrush(c))
            if (Round(t)) using (var p = jua.Path(t, px, x, y)) g.FillPath(b, p);
            else using (var f = Other(px)) g.DrawString(t, f, b, x, y, Tight);
    }

    public static Color Ink(int theme) { return theme == 1 ? Color.FromArgb(28, 38, 66) : theme == 2 ? Color.FromArgb(255, 250, 226) : Color.FromArgb(252, 253, 247); }
    public static Color Soft(int theme) { return theme == 1 ? Color.FromArgb(52, 84, 160) : theme == 2 ? Color.FromArgb(255, 214, 92) : Color.FromArgb(255, 226, 120); }

    // 글이 들어갈 자리
    public static RectangleF Body(int theme, float w, float h) { float x = theme == 1 ? w * 0.115f : w * 0.07f; return new RectangleF(x, h * 0.205f, w - x - w * 0.07f, h * 0.635f); }

    class Word { public string T; public float W; }
    static List<List<Word>> Flow(List<List<Word>> paras, float width, float space, Graphics g, bool cut)
    {
        var lines = new List<List<Word>>();
        foreach (var p in paras)
        {
            var line = new List<Word>(); float x = 0;
            foreach (var w0 in p)
            {
                var todo = new List<Word> { w0 };
                if (w0.W > width) { if (!cut) return null; todo = Split(g, w0.T, width); }
                foreach (var w in todo)
                {
                    if (line.Count > 0 && x + space + w.W > width) { lines.Add(line); line = new List<Word>(); x = 0; }
                    x += (line.Count > 0 ? space : 0) + w.W; line.Add(w);
                }
            }
            lines.Add(line);
        }
        return lines;
    }
    static List<Word> Split(Graphics g, string t, float width)
    {
        var r = new List<Word>(); string s = "";
        foreach (char c in t) { if (s != "" && !char.IsLowSurrogate(c) && Width(g, s + c, 100) > width) { r.Add(new Word { T = s, W = Width(g, s, 100) }); s = ""; } s += c; }
        if (s != "") r.Add(new Word { T = s, W = Width(g, s, 100) });
        return r;
    }
    static float LineWidth(List<Word> l, float space) { float x = 0; foreach (var w in l) x += w.W; return x + space * Math.Max(0, l.Count - 1); }

    // 자리에 꽉 차는 가장 큰 글씨로 그려요
    public static void Say(Graphics g, string text, RectangleF box, Color ink)
    {
        const float LH = 1.26f; float space = 28;
        var paras = new List<List<Word>>(); bool list = false; int filled = 0;
        foreach (var raw in text.Replace("\r", "").Trim().Split('\n'))
        {
            var p = new List<Word>();
            foreach (var t in raw.Split(new[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries)) p.Add(new Word { T = t, W = Width(g, t, 100) });
            if (p.Count > 0) { filled++; char c = p[0].T[0]; if (char.IsDigit(c) || c == '-' || c == '•' || c == '·' || c == '①') list = true; }
            paras.Add(p);
        }
        if (filled < 2) list = false;
        if (filled >= 4) list = true;
        float max = box.Height * 0.44f, min = box.Height / 13f, size = 0; List<List<Word>> best = null;
        foreach (bool cut in new[] { false, true })
        {
            for (float s = max; s >= (cut ? 10 : min); s *= 0.975f)
            {
                var l = Flow(paras, box.Width * 100 / s, space, g, cut);
                if (l != null && l.Count * s * LH <= box.Height) { best = l; size = s; break; }
            }
            if (best != null) break;
        }
        if (best == null) return;
        // 줄 수는 그대로 두고 줄 길이를 고르게 (마지막 줄에 한 낱말만 남지 않게)
        float lo = 0, hi = box.Width * 100 / size;
        for (int i = 0; i < 14; i++) { float mid = (lo + hi) / 2; var l = Flow(paras, mid, space, g, false); if (l != null && l.Count <= best.Count) { hi = mid; best = l; } else lo = mid; }
        float wide = 0; foreach (var l in best) wide = Math.Max(wide, LineWidth(l, space));
        float k = size / 100, y = box.Y + (box.Height - best.Count * size * LH) / 2;
        foreach (var l in best)
        {
            float x = box.X + (box.Width - (list ? wide : LineWidth(l, space)) * k) / 2;
            foreach (var w in l) { Text(g, w.T, size, ink, x, y + size * 0.1f); x += (w.W + space) * k; }
            y += size * LH;
        }
    }

    static GraphicsPath Round(float x, float y, float w, float h, float r)
    {
        var p = new GraphicsPath(); float d = r * 2;
        p.AddArc(x, y, d, d, 180, 90); p.AddArc(x + w - d, y, d, d, 270, 90); p.AddArc(x + w - d, y + h - d, d, d, 0, 90); p.AddArc(x, y + h - d, d, d, 90, 90); p.CloseFigure(); return p;
    }
    public static void Box(Graphics g, Color c, float x, float y, float w, float h, float r) { using (var p = Round(x, y, w, h, r)) using (var b = new SolidBrush(c)) g.FillPath(b, p); }

    public static Bitmap Back(int theme, int W, int H)
    {
        var bmp = new Bitmap(Math.Max(1, W), Math.Max(1, H));
        using (var g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias; float w = W, h = H;
            if (theme == 0) Chalk(g, w, h); else if (theme == 1) Note(g, w, h); else Night(g, w, h);
        }
        return bmp;
    }
    static void Chalk(Graphics g, float w, float h)
    {
        var rnd = new Random(7); float f = h * 0.032f;
        g.Clear(Color.FromArgb(166, 111, 62));
        for (int i = 0; i < 90; i++) using (var p = new Pen(Color.FromArgb(38, 96, 56, 24), 1 + (float)rnd.NextDouble() * h / 400)) { float y = (float)rnd.NextDouble() * h; g.DrawBezier(p, 0, y, w * .3f, y + h * .008f, w * .7f, y - h * .008f, w, y); }
        using (var b = new SolidBrush(Color.FromArgb(104, 62, 28))) g.FillRectangle(b, f - h * .006f, f - h * .006f, w - 2 * f + h * .012f, h * 0.905f + h * .012f);
        var board = new RectangleF(f, f, w - 2 * f, h * 0.905f);
        using (var b = new SolidBrush(Color.FromArgb(31, 86, 66))) g.FillRectangle(b, board);
        g.SetClip(board);
        for (int i = 0; i < 420; i++)     // 분필을 지운 자국: 가늘고 옅은 선을 비스듬히 겹쳐요
            using (var p = new Pen(Color.FromArgb(3 + rnd.Next(6), 255, 255, 255), h * (.003f + (float)rnd.NextDouble() * .02f)))
            { float x = (float)rnd.NextDouble() * w * 1.1f - w * .1f, y = (float)rnd.NextDouble() * h * 1.1f, l = w * (.1f + (float)rnd.NextDouble() * .3f); g.DrawLine(p, x, y, x + l, y - l * .16f); }
        using (var b = new SolidBrush(Color.FromArgb(48, 0, 0, 0))) g.FillRectangle(b, f, f, w, h * .009f);
        g.ResetClip();
        float ty = h * 0.943f;             // 분필 받침
        using (var b = new SolidBrush(Color.FromArgb(196, 140, 86))) g.FillRectangle(b, 0, ty, w, h * .02f);
        using (var b = new SolidBrush(Color.FromArgb(128, 80, 40))) g.FillRectangle(b, 0, ty + h * .02f, w, h);
        Color[] cs = { Color.White, Color.FromArgb(255, 226, 120), Color.FromArgb(255, 158, 178), Color.FromArgb(140, 206, 255) };
        for (int i = 0; i < 4; i++) { float x = w * .06f + i * h * .085f; Box(g, Color.FromArgb(60, 0, 0, 0), x, ty - h * .002f, h * .07f, h * .012f, h * .005f); Box(g, cs[i], x, ty - h * .013f, h * .07f, h * .015f, h * .006f); }
        float ex = w * .88f; Box(g, Color.FromArgb(52, 70, 110), ex, ty - h * .034f, h * .13f, h * .024f, h * .006f); Box(g, Color.FromArgb(232, 226, 210), ex, ty - h * .013f, h * .13f, h * .015f, h * .004f);
    }
    static void Note(Graphics g, float w, float h)
    {
        g.Clear(Color.FromArgb(47, 109, 203));
        using (var p = new Pen(Color.FromArgb(26, 255, 255, 255), h * .012f)) for (float x = -h; x < w; x += h * .07f) g.DrawLine(p, x, h, x + h, 0);
        float m = h * .035f;
        Box(g, Color.FromArgb(28, 70, 142), m, m + h * .012f, w - 2 * m, h - 2 * m, h * .03f);
        for (int i = 2; i >= 0; i--) Box(g, i == 0 ? Color.White : Color.FromArgb(222 - i * 8, 230 - i * 8, 242 - i * 6), m, m + i * h * .005f, w - 2 * m, h - 2 * m - h * .008f, h * .03f);
        using (var p = new Pen(Color.FromArgb(214, 229, 248), Math.Max(1, h * .0025f))) for (float y = h * .205f; y < h * .93f; y += h * .0635f) g.DrawLine(p, m, y, w - m, y);
        using (var p = new Pen(Color.FromArgb(255, 150, 160), Math.Max(1, h * .003f))) g.DrawLine(p, w * .098f, m, w * .098f, h - m - h * .01f);
        for (float y = h * .1f; y < h * .93f; y += h * .083f)
        {
            float x = m + h * .042f, d = h * .03f;
            using (var b = new SolidBrush(Color.FromArgb(36, 88, 172))) g.FillEllipse(b, x, y, d, d);
            using (var p = new Pen(Color.FromArgb(120, 134, 160), h * .0085f) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawBezier(p, x + d / 2, y + d / 2, x, y - d * .75f, m - h * .03f, y - d * .7f, m - h * .012f, y + d * .45f);
            using (var p = new Pen(Color.FromArgb(214, 222, 236), h * .003f)) g.DrawBezier(p, x + d / 2, y + d * .4f, x, y - d * .8f, m - h * .03f, y - d * .75f, m - h * .012f, y + d * .35f);
        }
    }
    static void Night(Graphics g, float w, float h)
    {
        using (var b = new LinearGradientBrush(new RectangleF(0, -1, w, h + 2), Color.FromArgb(17, 26, 74), Color.FromArgb(62, 74, 158), 90f)) g.FillRectangle(b, 0, 0, w, h);
        var rnd = new Random(23);
        for (int i = 0; i < 150; i++) { float x = (float)rnd.NextDouble() * w, y = (float)rnd.NextDouble() * h * .85f, r = h * (.0012f + (float)Math.Pow(rnd.NextDouble(), 4) * .0035f); using (var b = new SolidBrush(Color.FromArgb(110 + rnd.Next(120), 255, 246, 214))) g.FillEllipse(b, x - r, y - r, 2 * r, 2 * r); }
        float mr = h * .062f, mx = w * .5f, my = h * .105f;
        var moon = new List<PointF>();     // 바깥 둥근 선과 안쪽 둥근 선이 뾰족한 끝에서 만나요
        for (int i = 0; i <= 60; i++) { double t = Math.PI * (.5 + i / 60.0); moon.Add(new PointF(mx + mr * (float)Math.Cos(t), my - mr * (float)Math.Sin(t))); }
        for (int i = 60; i >= 0; i--) { double t = Math.PI * (.5 + i / 60.0); moon.Add(new PointF(mx + mr * .42f * (float)Math.Cos(t), my - mr * (float)Math.Sin(t))); }
        using (var c = new GraphicsPath()) using (var m = new Matrix()) using (var b = new SolidBrush(Color.FromArgb(255, 226, 120))) { c.AddPolygon(moon.ToArray()); m.RotateAt(-25, new PointF(mx, my)); c.Transform(m); g.FillPath(b, c); }
        Hill(g, w, h, .875f, .06f, 0.4f, Color.FromArgb(44, 56, 128)); Hill(g, w, h, .925f, .045f, 2.6f, Color.FromArgb(28, 38, 98));
        for (int i = 0; i < 15; i++) { float x = w * (.02f + i * .069f + (float)rnd.NextDouble() * .02f), s = h * (.045f + (float)rnd.NextDouble() * .04f), y = h * (.925f + .045f * (float)Math.Sin(2.6 + x / w * 6.3)) + h * .012f; using (var b = new SolidBrush(Color.FromArgb(18, 26, 72))) { g.FillPolygon(b, new[] { new PointF(x, y - s * 1.5f), new PointF(x + s * .42f, y - s * .55f), new PointF(x - s * .42f, y - s * .55f) }); g.FillPolygon(b, new[] { new PointF(x, y - s), new PointF(x + s * .55f, y), new PointF(x - s * .55f, y) }); g.FillRectangle(b, x - s * .06f, y - 1, s * .12f, s * .25f); } }
        Hill(g, w, h, .975f, .02f, 1.2f, Color.FromArgb(18, 26, 72));
    }
    static void Hill(Graphics g, float w, float h, float at, float amp, float ph, Color c)
    {
        var p = new List<PointF> { new PointF(-2, h + 2) };
        for (int i = 0; i <= 80; i++) p.Add(new PointF(w * i / 80f, h * (at + amp * (float)Math.Sin(ph + i / 80f * 6.3))));
        p.Add(new PointF(w + 2, h + 2)); using (var b = new SolidBrush(c)) g.FillPolygon(b, p.ToArray());
    }
}
