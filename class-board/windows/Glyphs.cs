// 글꼴 파일에서 글자 모양을 직접 읽어요. 컴퓨터에 깔린 글꼴이나 윈도우 버전과 상관없이 똑같이 보여요.
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Text;

class Glyphs
{
    readonly byte[] d; readonly Dictionary<string, int> at = new Dictionary<string, int>(); readonly Dictionary<char, int> map = new Dictionary<char, int>();
    readonly bool longLoca; readonly int wide; public readonly float Unit, Ascent;
    int U(int p) { return d[p] << 8 | d[p + 1]; }
    int I(int p) { return (short)U(p); }
    int L(int p) { return U(p) << 16 | U(p + 2); }

    public Glyphs(byte[] file)
    {
        d = file;
        for (int i = 0, n = U(4); i < n; i++) at[Encoding.ASCII.GetString(d, 12 + i * 16, 4)] = L(12 + i * 16 + 8);
        Unit = U(at["head"] + 18); longLoca = U(at["head"] + 50) == 1; Ascent = I(at["hhea"] + 4) / Unit; wide = U(at["hhea"] + 34);
        int c = at["cmap"];
        for (int i = 0, n = U(c + 2); i < n; i++)
        {
            int t = c + L(c + 4 + i * 8 + 4);
            if (U(t) != 4) continue;
            int s = U(t + 6) / 2, end = t + 14, start = end + s * 2 + 2, delta = start + s * 2, range = delta + s * 2;
            for (int k = 0; k < s; k++)
                for (int ch = U(start + k * 2); ch <= U(end + k * 2) && ch < 0xffff; ch++)
                {
                    int r = U(range + k * 2), g = r == 0 ? ch + U(delta + k * 2) & 0xffff : U(range + k * 2 + r + (ch - U(start + k * 2)) * 2);
                    if (r != 0 && g != 0) g = g + U(delta + k * 2) & 0xffff;
                    if (g != 0) map[(char)ch] = g;
                }
        }
    }
    public bool Has(string t) { foreach (char c in t) if (!map.ContainsKey(c)) return false; return true; }
    float Step(int g) { return U(at["hmtx"] + System.Math.Min(g, wide - 1) * 4) / Unit; }
    public float Width(string t) { float w = 0; foreach (char c in t) w += Step(map[c]); return w; }
    public GraphicsPath Path(string t, float px, float x, float y)
    {
        var p = new GraphicsPath(FillMode.Winding); y += Ascent * px;
        foreach (char c in t) { Add(p, map[c], x, y, px / Unit, 0); x += Step(map[c]) * px; }
        return p;
    }
    void Add(GraphicsPath path, int g, float ox, float oy, float k, int deep)
    {
        int loca = at["loca"], a = longLoca ? L(loca + g * 4) : U(loca + g * 2) * 2, b = longLoca ? L(loca + g * 4 + 4) : U(loca + g * 2 + 2) * 2;
        if (a == b || deep > 5) return;
        int p = at["glyf"] + a, n = I(p); p += 10;
        if (n < 0)      // 다른 글자 조각을 모아 만든 글자
        {
            int f;
            do
            {
                f = U(p); int sub = U(p + 2); p += 4; float dx, dy;
                if ((f & 1) != 0) { dx = I(p); dy = I(p + 2); p += 4; } else { dx = (sbyte)d[p]; dy = (sbyte)d[p + 1]; p += 2; }
                p += (f & 8) != 0 ? 2 : (f & 0x40) != 0 ? 4 : (f & 0x80) != 0 ? 8 : 0;
                Add(path, sub, ox + dx * k, oy - dy * k, k, deep + 1);
            } while ((f & 0x20) != 0);
            return;
        }
        int ends = p, count = U(p + n * 2 - 2) + 1; p += n * 2; p += 2 + U(p);
        var flag = new byte[count];
        for (int i = 0; i < count; i++) { byte f = d[p++]; flag[i] = f; if ((f & 8) != 0) for (int r = d[p++]; r > 0; r--) flag[++i] = f; }
        var xs = new float[count]; var ys = new float[count];
        for (int i = 0, v = 0; i < count; i++) { if ((flag[i] & 2) != 0) v += (flag[i] & 16) != 0 ? d[p++] : -d[p++]; else if ((flag[i] & 16) == 0) { v += I(p); p += 2; } xs[i] = ox + v * k; }
        for (int i = 0, v = 0; i < count; i++) { if ((flag[i] & 4) != 0) v += (flag[i] & 32) != 0 ? d[p++] : -d[p++]; else if ((flag[i] & 32) == 0) { v += I(p); p += 2; } ys[i] = oy - v * k; }
        for (int e = 0, from = 0; e < n; e++)
        {
            int to = U(ends + e * 2), m = to - from + 1;
            if (m > 2)
            {
                var pt = new List<PointF>(); var on = new List<bool>();
                for (int i = 0; i < m; i++)
                {
                    int q = from + i, z = from + (i + 1) % m; pt.Add(new PointF(xs[q], ys[q])); on.Add((flag[q] & 1) != 0);
                    if ((flag[q] & 1) == 0 && (flag[z] & 1) == 0) { pt.Add(new PointF((xs[q] + xs[z]) / 2, (ys[q] + ys[z]) / 2)); on.Add(true); }
                }
                int s = on.IndexOf(true), c = pt.Count; PointF cur = pt[s]; path.StartFigure();
                for (int i = 1; i <= c; i++)
                {
                    PointF q = pt[(s + i) % c];
                    if (on[(s + i) % c]) { path.AddLine(cur, q); cur = q; continue; }
                    PointF z = pt[(s + ++i) % c];
                    path.AddBezier(cur, new PointF(cur.X + (q.X - cur.X) * 2 / 3, cur.Y + (q.Y - cur.Y) * 2 / 3), new PointF(z.X + (q.X - z.X) * 2 / 3, z.Y + (q.Y - z.Y) * 2 / 3), z); cur = z;
                }
                path.CloseFigure();
            }
            from = to + 1;
        }
    }
}
