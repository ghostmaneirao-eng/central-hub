"""Trava de instancia unica (ADR-001): mutex nomeado do Windows pego ANTES de carregar torch/whisperx.
O mutex some junto com o processo, entao nunca fica trava velha."""
import ctypes
import sys

ERROR_ALREADY_EXISTS = 183
_handle = None


def garantir(porta: int) -> None:
    global _handle
    if sys.platform != "win32":
        return
    k32 = ctypes.WinDLL("kernel32", use_last_error=True)
    k32.CreateMutexW.restype = ctypes.c_void_p
    _handle = k32.CreateMutexW(None, False, f"Local\\AeWhisperServer_{porta}")
    if ctypes.get_last_error() == ERROR_ALREADY_EXISTS:
        print("O servidor do AeWhisper ja esta rodando ou carregando. Espere aparecer SERVIDOR PRONTO na outra janela.")
        sys.exit(0)
