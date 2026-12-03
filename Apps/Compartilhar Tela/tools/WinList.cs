// Lista monitores e janelas visiveis (Windows) em JSON, para escolher a tela da captura pela placa.
// Monitores na ordem do EnumDisplayMonitors (a mesma do monitor_idx do gfxcapture). Coordenadas em pixels
// fisicos (processo com DPI por monitor). Janelas: visiveis, com titulo, nao minimizadas, nao "cloaked"
// (UWP escondida / outra area de trabalho), sem janela dona e que nao sejam de ferramenta.
// Compilado na primeira vez pelo lib/winlist.js com o csc do .NET Framework 4.
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

static class WinList
{
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
    [StructLayout(LayoutKind.Sequential)] struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }
    delegate bool MonitorProc(IntPtr hMon, IntPtr hdc, ref RECT r, IntPtr data);
    delegate bool WindowProc(IntPtr hwnd, IntPtr data);

    [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr hdc, IntPtr clip, MonitorProc cb, IntPtr data);
    [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr hMon, ref MONITORINFO mi);
    [DllImport("user32.dll")] static extern bool EnumWindows(WindowProc cb, IntPtr data);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd, uint cmd);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr hwnd, int idx);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd, StringBuilder s, int max);
    [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd, out RECT r);
    [DllImport("user32.dll")] static extern IntPtr SetProcessDpiAwarenessContext(IntPtr ctx);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hwnd, int attr, out RECT r, int size);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hwnd, int attr, out int v, int size);

    const uint GW_OWNER = 4;
    const int GWL_EXSTYLE = -20;
    const int WS_EX_TOOLWINDOW = 0x80;
    const int DWMWA_EXTENDED_FRAME_BOUNDS = 9;
    const int DWMWA_CLOAKED = 14;

    static string Esc(string s)
    {
        var b = new StringBuilder();
        foreach (char c in s)
        {
            if (c == '"' || c == '\\') b.Append('\\').Append(c);
            else if (c < 0x20) b.Append(' ');
            else b.Append(c);
        }
        return b.ToString();
    }

    static int Main()
    {
        try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch { try { SetProcessDPIAware(); } catch { } }
        var json = new StringBuilder("{\"monitors\":[");
        bool primeiro = true;
        EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr h, IntPtr dc, ref RECT r, IntPtr d) =>
        {
            var mi = new MONITORINFO { cbSize = Marshal.SizeOf(typeof(MONITORINFO)) };
            GetMonitorInfo(h, ref mi);
            var m = mi.rcMonitor;
            json.Append(primeiro ? "" : ",").AppendFormat("{{\"x\":{0},\"y\":{1},\"w\":{2},\"h\":{3},\"primary\":{4}}}", m.L, m.T, m.R - m.L, m.B - m.T, (mi.dwFlags & 1) == 1 ? "true" : "false");
            primeiro = false;
            return true;
        }, IntPtr.Zero);
        json.Append("],\"windows\":[");
        primeiro = true;
        EnumWindows((IntPtr w, IntPtr d) =>
        {
            if (!IsWindowVisible(w) || IsIconic(w) || GetWindow(w, GW_OWNER) != IntPtr.Zero) return true;
            if ((GetWindowLong(w, GWL_EXSTYLE) & WS_EX_TOOLWINDOW) != 0) return true;
            int cloaked;
            if (DwmGetWindowAttribute(w, DWMWA_CLOAKED, out cloaked, 4) == 0 && cloaked != 0) return true;
            int n = GetWindowTextLength(w);
            if (n == 0) return true;
            var t = new StringBuilder(n + 1);
            GetWindowText(w, t, t.Capacity);
            RECT r;
            if (DwmGetWindowAttribute(w, DWMWA_EXTENDED_FRAME_BOUNDS, out r, Marshal.SizeOf(typeof(RECT))) != 0) GetWindowRect(w, out r);
            int ww = r.R - r.L, hh = r.B - r.T;
            if (ww < 120 || hh < 80) return true;
            json.Append(primeiro ? "" : ",").AppendFormat("{{\"hwnd\":{0},\"title\":\"{1}\",\"x\":{2},\"y\":{3},\"w\":{4},\"h\":{5}}}", w.ToInt64(), Esc(t.ToString()), r.L, r.T, ww, hh);
            primeiro = false;
            return true;
        }, IntPtr.Zero);
        json.Append("]}");
        var saida = Console.OpenStandardOutput();
        var bytes = new UTF8Encoding(false).GetBytes(json.ToString());
        saida.Write(bytes, 0, bytes.Length);
        return 0;
    }
}
