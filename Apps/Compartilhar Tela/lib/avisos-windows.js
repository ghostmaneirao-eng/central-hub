// Aviso do Windows (canto da tela) sem instalar nada: PowerShell 5.1 + Windows.UI.Notifications.
// Texto vai por variavel de ambiente, nunca montado dentro do script (sem injecao).
// Tambem liga/desliga "Abrir com o Windows" (HKCU\...\Run, so deste usuario).
import { execFile } from 'node:child_process';
import path from 'node:path';

const SCRIPT = `
[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null
$x = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)
$t = $x.GetElementsByTagName('text')
$t.Item(0).AppendChild($x.CreateTextNode($env:CT_TITULO)) > $null
$t.Item(1).AppendChild($x.CreateTextNode($env:CT_TEXTO)) > $null
$app = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe'
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($app).Show([Windows.UI.Notifications.ToastNotification]::new($x))
`;

export function avisoWindows(titulo, texto, { run = execFile, log = () => {} } = {}) {
  if (process.platform !== 'win32') return;
  run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', SCRIPT], {
    windowsHide: true,
    env: { ...process.env, CT_TITULO: String(titulo).slice(0, 120), CT_TEXTO: String(texto).slice(0, 200) },
  }, (e) => e && log(`Aviso do Windows falhou: ${e.message}`, 'warn'));
}

const CHAVE = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const NOME = 'TransmitirTela';

export function comandoInicializacao(root, node = process.execPath) {
  return `wscript.exe "${path.join(root, 'iniciar-oculto.vbs')}" "${node}"`;
}

export function inicializacao({ root, run = execFile }) {
  return {
    ligada: () =>
      new Promise((ok) => {
        if (process.platform !== 'win32') return ok(false);
        run('reg', ['query', CHAVE, '/v', NOME], { windowsHide: true }, (e) => ok(!e));
      }),
    definir: (ligar) =>
      new Promise((ok, falha) => {
        if (process.platform !== 'win32') return falha(new Error('Só no Windows.'));
        const args = ligar ? ['add', CHAVE, '/v', NOME, '/d', comandoInicializacao(root), '/f'] : ['delete', CHAVE, '/v', NOME, '/f'];
        run('reg', args, { windowsHide: true }, (e) => (e && ligar ? falha(e) : ok(ligar)));
      }),
  };
}
