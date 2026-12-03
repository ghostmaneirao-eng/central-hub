$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public static class Inp {
  [StructLayout(LayoutKind.Sequential)]
  public struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Sequential)]
  public struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Explicit)]
  public struct INPUTUNION { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
  [StructLayout(LayoutKind.Sequential)]
  public struct INPUT { public uint type; public INPUTUNION u; }

  [DllImport("user32.dll", SetLastError=true)]
  static extern uint SendInput(uint n, INPUT[] inputs, int size);
  [DllImport("user32.dll")]
  static extern uint MapVirtualKey(uint code, uint mapType);

  static void Send(INPUT i) { SendInput(1, new INPUT[] { i }, Marshal.SizeOf(typeof(INPUT))); }

  static void Mouse(int dx, int dy, uint data, uint flags) {
    INPUT i = new INPUT(); i.type = 0;
    i.u.mi.dx = dx; i.u.mi.dy = dy; i.u.mi.mouseData = data; i.u.mi.dwFlags = flags;
    Send(i);
  }

  public static void Move(int dx, int dy) { Mouse(dx, dy, 0, 0x0001); }

  public static void Btn(string b, bool down) {
    uint f = 0;
    if (b == "l") f = down ? 0x0002u : 0x0004u;
    else if (b == "r") f = down ? 0x0008u : 0x0010u;
    else if (b == "m") f = down ? 0x0020u : 0x0040u;
    if (f != 0) Mouse(0, 0, 0, f);
  }

  public static void Wheel(int delta, bool horiz) {
    Mouse(0, 0, unchecked((uint)delta), horiz ? 0x1000u : 0x0800u);
  }

  static bool IsExt(int vk) {
    return (vk >= 0x21 && vk <= 0x2E) || vk == 0x5B || vk == 0x5C || vk == 0x6F || vk == 0x90;
  }

  public static void Key(int vk, bool up) {
    INPUT i = new INPUT(); i.type = 1;
    i.u.ki.wVk = (ushort)vk;
    i.u.ki.wScan = (ushort)MapVirtualKey((uint)vk, 0);
    uint f = up ? 0x0002u : 0u;
    if (IsExt(vk)) f |= 0x0001u;
    i.u.ki.dwFlags = f;
    Send(i);
  }

  public static void Unicode(char c) {
    INPUT d = new INPUT(); d.type = 1; d.u.ki.wScan = (ushort)c; d.u.ki.dwFlags = 0x0004u;
    Send(d);
    INPUT u = new INPUT(); u.type = 1; u.u.ki.wScan = (ushort)c; u.u.ki.dwFlags = 0x0004u | 0x0002u;
    Send(u);
  }
}
"@

[Console]::Out.WriteLine('ready')
[Console]::Out.Flush()

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  $p = $line.Split(' ')
  try {
    switch ($p[0]) {
      'M'  { [Inp]::Move([int]$p[1], [int]$p[2]) }
      'BD' { [Inp]::Btn($p[1], $true) }
      'BU' { [Inp]::Btn($p[1], $false) }
      'W'  { [Inp]::Wheel([int]$p[1], $false) }
      'HW' { [Inp]::Wheel([int]$p[1], $true) }
      'KD' { [Inp]::Key([int]$p[1], $false) }
      'KU' { [Inp]::Key([int]$p[1], $true) }
      'K'  { [Inp]::Key([int]$p[1], $false); [Inp]::Key([int]$p[1], $true) }
      'C'  {
        $vks = $p[1].Split(',') | ForEach-Object { [int]$_ }
        foreach ($v in $vks) { [Inp]::Key($v, $false) }
        [array]::Reverse($vks)
        foreach ($v in $vks) { [Inp]::Key($v, $true) }
      }
      'T'  {
        $text = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($p[1]))
        foreach ($ch in $text.ToCharArray()) {
          if ($ch -eq "`n") { [Inp]::Key(13, $false); [Inp]::Key(13, $true) }
          elseif ($ch -eq "`r") { }
          elseif ($ch -eq "`t") { [Inp]::Key(9, $false); [Inp]::Key(9, $true) }
          else { [Inp]::Unicode($ch) }
        }
      }
    }
  } catch { }
}
