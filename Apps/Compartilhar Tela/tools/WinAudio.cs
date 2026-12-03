// Captura o som do Windows e escreve PCM cru no stdout, para o painel tocar na transmissao.
//   winaudio.exe --system     tudo o que toca no PC (loopback do alto-falante padrao)
//   winaudio.exe --hwnd N     so o processo dono da janela N (process loopback, Windows 10 2004+)
// Saida: uma linha JSON {"sr":48000,"ch":2,"fmt":"f32"|"s16"} e depois o PCM intercalado.
// Silencio (nada tocando) nao gera dados: o painel completa com silencio.
// Compilado na primeira vez pelo lib/winaudio.js com o csc do .NET Framework 4 (ou vem pronto em tools/prebuilt).
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

static class WinAudio
{
    // ---------- COM ----------
    [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumeratorCo { }

    [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDeviceEnumerator
    {
        int EnumAudioEndpoints(int dataFlow, int mask, out IntPtr devices);
        int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device);
    }

    [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IMMDevice
    {
        int Activate(ref Guid iid, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
    }

    [ComImport, Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioClient
    {
        int Initialize(int shareMode, int streamFlags, long bufferDuration, long periodicity, IntPtr format, IntPtr sessionGuid);
        int GetBufferSize(out uint frames);
        int GetStreamLatency(out long latency);
        int GetCurrentPadding(out uint padding);
        int IsFormatSupported(int shareMode, IntPtr format, out IntPtr closest);
        int GetMixFormat(out IntPtr format);
        int GetDevicePeriod(out long def, out long min);
        int Start();
        int Stop();
        int Reset();
        int SetEventHandle(IntPtr handle);
        int GetService(ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object service);
    }

    [ComImport, Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAudioCaptureClient
    {
        int GetBuffer(out IntPtr data, out uint frames, out uint flags, out ulong devicePosition, out ulong qpcPosition);
        int ReleaseBuffer(uint frames);
        int GetNextPacketSize(out uint frames);
    }

    [ComImport, Guid("41D949AB-9862-444A-80F6-C261334DA5EB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IActivateAudioInterfaceCompletionHandler
    {
        void ActivateCompleted(IActivateAudioInterfaceAsyncOperation op);
    }

    [ComImport, Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IActivateAudioInterfaceAsyncOperation
    {
        void GetActivateResult(out int hr, [MarshalAs(UnmanagedType.IUnknown)] out object iface);
    }

    [ComImport, Guid("94ea2b94-e9cc-49e0-c0ff-ee64ca8f5b90"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IAgileObject { }

    class Concluido : IActivateAudioInterfaceCompletionHandler, IAgileObject
    {
        public readonly ManualResetEvent Pronto = new ManualResetEvent(false);
        public int Hr = -1;
        public object Cliente;
        public void ActivateCompleted(IActivateAudioInterfaceAsyncOperation op)
        {
            op.GetActivateResult(out Hr, out Cliente);
            Pronto.Set();
        }
    }

    [DllImport("Mmdevapi.dll", ExactSpelling = true, PreserveSig = false)]
    static extern void ActivateAudioInterfaceAsync([MarshalAs(UnmanagedType.LPWStr)] string path, [MarshalAs(UnmanagedType.LPStruct)] Guid riid, IntPtr activationParams, IActivateAudioInterfaceCompletionHandler handler, out IActivateAudioInterfaceAsyncOperation op);

    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);

    const int AUDCLNT_STREAMFLAGS_LOOPBACK = 0x00020000;
    const int AUDCLNT_STREAMFLAGS_EVENTCALLBACK = 0x00040000;
    const int AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM = unchecked((int)0x80000000);
    const int AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY = 0x08000000;
    const uint AUDCLNT_BUFFERFLAGS_SILENT = 2;
    static readonly Guid IID_IAudioClient = new Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2");
    static readonly Guid IID_IAudioCaptureClient = new Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317");

    static void Falha(string msg, int codigo)
    {
        Console.Error.WriteLine(msg);
        Environment.Exit(codigo);
    }

    static void Checa(int hr, string onde)
    {
        if (hr < 0) Falha(onde + " falhou (0x" + hr.ToString("X8") + ")", 3);
    }

    [MTAThread]
    static int Main(string[] args)
    {
        uint pid = 0;
        bool sistema = args.Length > 0 && args[0] == "--system";
        if (!sistema)
        {
            if (args.Length < 2 || (args[0] != "--hwnd" && args[0] != "--pid")) Falha("uso: winaudio.exe --system | --hwnd N | --pid N", 2);
            long h;
            if (!long.TryParse(args[1], out h)) Falha("número inválido", 2);
            if (args[0] == "--pid") pid = (uint)h;
            else GetWindowThreadProcessId(new IntPtr(h), out pid);
            if (pid == 0) Falha("janela não encontrada", 4);
        }

        IAudioClient cliente;
        IntPtr formato;
        int sr, ch, bits;
        bool flutuante;
        if (sistema)
        {
            // loopback do alto-falante padrao, no formato de mixagem do Windows
            var en = (IMMDeviceEnumerator)new MMDeviceEnumeratorCo();
            IMMDevice dev;
            Checa(en.GetDefaultAudioEndpoint(0 /* eRender */, 0 /* eConsole */, out dev), "alto-falante padrão");
            object o;
            Guid iid = IID_IAudioClient;
            Checa(dev.Activate(ref iid, 23 /* CLSCTX_ALL */, IntPtr.Zero, out o), "ativar o áudio");
            cliente = (IAudioClient)o;
            Checa(cliente.GetMixFormat(out formato), "formato de mixagem");
            ch = Marshal.ReadInt16(formato, 2);
            sr = Marshal.ReadInt32(formato, 4);
            bits = Marshal.ReadInt16(formato, 14);
            int tag = (ushort)Marshal.ReadInt16(formato, 0);
            // WAVE_FORMAT_IEEE_FLOAT (3) ou EXTENSIBLE (0xFFFE) com SubFormat float: o 1o campo do GUID e 3
            flutuante = tag == 3 || (tag == 0xFFFE && Marshal.ReadInt32(formato, 24) == 3);
            Checa(cliente.Initialize(0, AUDCLNT_STREAMFLAGS_LOOPBACK | AUDCLNT_STREAMFLAGS_EVENTCALLBACK, 2000000, 0, formato, IntPtr.Zero), "iniciar o loopback");
        }
        else
        {
            // process loopback: so o processo da janela e os filhos dele
            IntPtr prm = Marshal.AllocHGlobal(12);
            Marshal.WriteInt32(prm, 0, 1);                 // AUDIOCLIENT_ACTIVATION_TYPE_PROCESS_LOOPBACK
            Marshal.WriteInt32(prm, 4, (int)pid);          // TargetProcessId
            Marshal.WriteInt32(prm, 8, 0);                 // PROCESS_LOOPBACK_MODE_INCLUDE_TARGET_PROCESS_TREE
            IntPtr pv = Marshal.AllocHGlobal(24);          // PROPVARIANT com VT_BLOB
            for (int i = 0; i < 24; i += 4) Marshal.WriteInt32(pv, i, 0);
            Marshal.WriteInt16(pv, 0, 65);                 // VT_BLOB
            Marshal.WriteInt32(pv, 8, 12);                 // cbSize
            Marshal.WriteIntPtr(pv, IntPtr.Size == 8 ? 16 : 12, prm);
            var fim = new Concluido();
            IActivateAudioInterfaceAsyncOperation op;
            try { ActivateAudioInterfaceAsync("VAD\\Process_Loopback", IID_IAudioClient, pv, fim, out op); }
            catch (Exception e) { Falha("som de janela indisponível neste Windows: " + e.Message, 5); return 5; }
            if (!fim.Pronto.WaitOne(5000)) Falha("o Windows não respondeu ao pedido de áudio da janela", 5);
            Checa(fim.Hr, "ativar o áudio da janela");
            cliente = (IAudioClient)fim.Cliente;
            // formato pedido: PCM 16 bits, 48 kHz, estereo (o Windows converte)
            sr = 48000; ch = 2; bits = 16; flutuante = false;
            formato = Marshal.AllocHGlobal(18);
            Marshal.WriteInt16(formato, 0, 1);             // WAVE_FORMAT_PCM
            Marshal.WriteInt16(formato, 2, (short)ch);
            Marshal.WriteInt32(formato, 4, sr);
            Marshal.WriteInt32(formato, 8, sr * ch * bits / 8);
            Marshal.WriteInt16(formato, 12, (short)(ch * bits / 8));
            Marshal.WriteInt16(formato, 14, (short)bits);
            Marshal.WriteInt16(formato, 16, 0);
            Checa(cliente.Initialize(0, AUDCLNT_STREAMFLAGS_LOOPBACK | AUDCLNT_STREAMFLAGS_EVENTCALLBACK | AUDCLNT_STREAMFLAGS_AUTOCONVERTPCM | AUDCLNT_STREAMFLAGS_SRC_DEFAULT_QUALITY, 2000000, 0, formato, IntPtr.Zero), "iniciar o áudio da janela");
        }

        if (!flutuante && bits != 16) Falha("formato de áudio não suportado (" + bits + " bits)", 6);
        var evento = new AutoResetEvent(false);
        Checa(cliente.SetEventHandle(evento.SafeWaitHandle.DangerousGetHandle()), "evento de áudio");
        object svc;
        Guid iidCap = IID_IAudioCaptureClient;
        Checa(cliente.GetService(ref iidCap, out svc), "cliente de captura");
        var cap = (IAudioCaptureClient)svc;

        var saida = Console.OpenStandardOutput();
        var cab = Encoding.ASCII.GetBytes("{\"sr\":" + sr + ",\"ch\":" + ch + ",\"fmt\":\"" + (flutuante ? "f32" : "s16") + "\"}\n");
        saida.Write(cab, 0, cab.Length);
        saida.Flush();
        int bloco = ch * (flutuante ? 4 : 2);
        byte[] buf = new byte[0];
        Checa(cliente.Start(), "começar a captura");
        try
        {
            for (;;)
            {
                evento.WaitOne(100);
                uint n;
                while (cap.GetNextPacketSize(out n) >= 0 && n > 0)
                {
                    IntPtr dados; uint quadros, flags; ulong p1, p2;
                    if (cap.GetBuffer(out dados, out quadros, out flags, out p1, out p2) < 0) break;
                    int tam = (int)quadros * bloco;
                    if (buf.Length < tam) buf = new byte[tam];
                    if ((flags & AUDCLNT_BUFFERFLAGS_SILENT) != 0) Array.Clear(buf, 0, tam);
                    else Marshal.Copy(dados, buf, 0, tam);
                    cap.ReleaseBuffer(quadros);
                    saida.Write(buf, 0, tam);
                }
                saida.Flush();
            }
        }
        catch (IOException) { /* o servidor fechou: acabou */ }
        cliente.Stop();
        return 0;
    }
}
