' Abre o servidor do Transmitir Tela sem janela (opcao "Abrir com o Windows" da aba Amigos).
' Uso: wscript.exe iniciar-oculto.vbs "C:\caminho\node.exe"
Set sh = CreateObject("WScript.Shell")
sh.CurrentDirectory = CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName)
sh.Run """" & WScript.Arguments(0) & """ server.js --fundo", 0, False
