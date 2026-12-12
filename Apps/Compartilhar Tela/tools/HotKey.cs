// Atalhos globais (funcionam com qualquer programa em foco) para trocar a tela transmitida:
//   Ctrl+Alt+PageUp = anterior · Ctrl+Alt+PageDown = proxima · Ctrl+Alt+1..9 = direto · Ctrl+Alt+P = pausar
// (Ctrl+Alt+setas fica de fora: drivers Intel usam para girar a tela.)
// Escreve uma linha por tecla no stdout: "prev", "next" ou "n:3". Atalho ja usado por outro programa
// aparece como "ocupado:<nome>" no inicio. Termina quando o stdin fecha (o servidor saiu).
using System;
using System.Runtime.InteropServices;
using System.Threading;

static class HotKey
{
    [StructLayout(LayoutKind.Sequential)] struct MSG { public IntPtr hwnd; public uint message; public IntPtr wParam; public IntPtr lParam; public uint time; public int x, y; }
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr hwnd, int id, uint mods, uint vk);
    [DllImport("user32.dll")] static extern int GetMessage(out MSG msg, IntPtr hwnd, uint min, uint max);
    [DllImport("user32.dll")] static extern bool PostThreadMessage(uint thread, uint msg, IntPtr w, IntPtr l);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();

    const uint MOD_ALT = 1, MOD_CONTROL = 2, MOD_NOREPEAT = 0x4000;
    const uint WM_HOTKEY = 0x312, WM_QUIT = 0x12;

    static void Diz(string s) { Console.Out.WriteLine(s); Console.Out.Flush(); }

    static int Main()
    {
        uint mods = MOD_CONTROL | MOD_ALT | MOD_NOREPEAT;
        if (!RegisterHotKey(IntPtr.Zero, 1, mods, 0x21)) Diz("ocupado:Ctrl+Alt+PageUp");
        if (!RegisterHotKey(IntPtr.Zero, 2, mods, 0x22)) Diz("ocupado:Ctrl+Alt+PageDown");
        if (!RegisterHotKey(IntPtr.Zero, 3, mods, 0x50)) Diz("ocupado:Ctrl+Alt+P");
        for (int i = 1; i <= 9; i++)
            if (!RegisterHotKey(IntPtr.Zero, 10 + i, mods, (uint)(0x30 + i))) Diz("ocupado:Ctrl+Alt+" + i);
        Diz("pronto");

        // stdin fechado = o servidor saiu: encerra o laco de mensagens
        uint tid = GetCurrentThreadId();
        new Thread(() => { try { while (Console.In.Read() >= 0) { } } catch { } PostThreadMessage(tid, WM_QUIT, IntPtr.Zero, IntPtr.Zero); }) { IsBackground = true }.Start();

        MSG m;
        while (GetMessage(out m, IntPtr.Zero, 0, 0) > 0)
        {
            if (m.message != WM_HOTKEY) continue;
            int id = m.wParam.ToInt32();
            if (id == 1) Diz("prev");
            else if (id == 2) Diz("next");
            else if (id == 3) Diz("pause");
            else if (id > 10) Diz("n:" + (id - 10));
        }
        return 0;
    }
}
