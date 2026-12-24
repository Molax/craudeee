# Opens Windows' own voice typing (Win+H) in the window in front, which writes in the box that has the focus.
# -Seco = says the keys and presses none: the only way a test may run it.
param([switch]$Seco)
$ErrorActionPreference = 'Stop'
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class CraudeVoz {
  [StructLayout(LayoutKind.Sequential)] public struct Tecla { public ushort vk; public ushort scan; public uint flags; public uint time; public IntPtr extra; }
  [StructLayout(LayoutKind.Sequential)] public struct Mouse { public int dx; public int dy; public uint data; public uint flags; public uint time; public IntPtr extra; } // the largest of the three: gives the size Windows checks
  [StructLayout(LayoutKind.Explicit)] public struct Um { [FieldOffset(0)] public Mouse mouse; [FieldOffset(0)] public Tecla tecla; }
  [StructLayout(LayoutKind.Sequential)] public struct Entrada { public uint tipo; public Um um; }
  [DllImport("user32.dll")] static extern uint SendInput(uint n, Entrada[] l, int tamanho);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vk);
  static Entrada Faz(ushort vk, uint flags) { var e = new Entrada(); e.tipo = 1; e.um.tecla.vk = vk; e.um.tecla.flags = flags; return e; }
  public static readonly Entrada[] Teclas = { Faz(0x5B, 1), Faz(0x48, 0), Faz(0x48, 2), Faz(0x5B, 3) }; // 1 = extended key, 2 = up
  public static readonly int Tamanho = Marshal.SizeOf(typeof(Entrada));
  static bool Presa() { foreach (var vk in new[] { 0x10, 0x11, 0x12, 0x5B, 0x5C }) if (GetAsyncKeyState(vk) < 0) return true; return false; }
  public static bool Aperta() {
    for (var n = 0; n < 40 && Presa(); n++) System.Threading.Thread.Sleep(50); // Alt still down from Alt+M would make it another shortcut
    return SendInput((uint)Teclas.Length, Teclas, Tamanho) == Teclas.Length;
  }
}
'@
if ($Seco) {
  $nomes = @{ 0x5B = 'Win'; 0x48 = 'H' }
  ([CraudeVoz]::Teclas | ForEach-Object { $nomes[[int]$_.um.tecla.vk] + $(if ($_.um.tecla.flags -band 2) { ' up' } else { ' down' }) }) -join ', '
  "$([CraudeVoz]::Tamanho) of $(if ([IntPtr]::Size -eq 8) { 40 } else { 28 }) bytes"
  exit 0
}
if ([CraudeVoz]::Aperta()) { exit 0 }
exit 1
