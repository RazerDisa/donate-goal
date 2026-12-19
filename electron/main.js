// Windows-приложение Donate Goal: сервер работает внутри приложения,
// панель открывается в окне, приложение живёт в трее, пока открыт OBS.
import { app, BrowserWindow, Tray, Menu, shell, clipboard, dialog, nativeImage, Notification } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import updaterPkg from 'electron-updater';
import { startServer } from '../lib/app.js';

const { autoUpdater } = updaterPkg;
const DIR = path.dirname(fileURLToPath(import.meta.url));
const ICON = path.join(DIR, 'icons', 'icon.png');
const TRAY_ICON = path.join(DIR, 'icons', 'tray.png');
const startHidden = process.argv.includes('--hidden');

let win = null;
let tray = null;
let srv = null;
let quitting = false;
let trayHintShown = false;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showWindow());
  app.whenReady().then(init);
}

async function init() {
  app.setAppUserModelId('ru.donategoal.app');
  Menu.setApplicationMenu(null);
  try {
    srv = await startServer({ dataDir: app.getPath('userData') });
  } catch (e) {
    dialog.showErrorBox(
      'Donate Goal',
      e.code === 'EADDRINUSE'
        ? 'Порт 3777 уже занят. Возможно, Donate Goal уже запущен (проверьте значок в трее) или порт занят другой программой.'
        : `Не удалось запустить сервер: ${e.message}`,
    );
    app.exit(1);
    return;
  }
  createTray();
  if (!startHidden) showWindow();
  if (app.isPackaged) {
    autoUpdater.on('update-downloaded', (info) => {
      new Notification({ title: 'Donate Goal', body: `Обновление ${info.version} скачано и установится при выходе из приложения.` }).show();
    });
    autoUpdater.checkForUpdates().catch(() => {});
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 760,
    minHeight: 560,
    title: 'Donate Goal',
    icon: ICON,
    backgroundColor: '#0f1020',
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  win.loadURL(srv.panelUrl);
  win.once('ready-to-show', () => win.show());

  // Ссылки target=_blank открываем в обычном браузере
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // В самом окне разрешаем только панель и вход в DonationAlerts
  win.webContents.on('will-navigate', (e, url) => {
    const host = new URL(url).hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('donationalerts.com')) return;
    e.preventDefault();
    shell.openExternal(url);
  });

  // Крестик сворачивает в трей: оверлей в OBS должен продолжать работать
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    win.hide();
    if (!trayHintShown && Notification.isSupported()) {
      trayHintShown = true;
      new Notification({ title: 'Donate Goal работает в фоне', body: 'Полоска в OBS продолжает обновляться. Закрыть приложение можно через значок в трее.' }).show();
    }
  });
}

function showWindow() {
  if (!srv) return;
  if (!win || win.isDestroyed()) createWindow();
  else {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  }
}

function buildTrayMenu() {
  const autostart = app.getLoginItemSettings().openAtLogin;
  return Menu.buildFromTemplate([
    { label: 'Открыть панель', click: showWindow },
    {
      label: 'Скопировать ссылку для OBS',
      click: () => {
        clipboard.writeText(srv.overlayUrl);
        new Notification({ title: 'Donate Goal', body: `Скопировано: ${srv.overlayUrl}` }).show();
      },
    },
    { label: 'Открыть оверлей в браузере', click: () => shell.openExternal(srv.overlayUrl) },
    { type: 'separator' },
    {
      label: 'Запускать вместе с Windows',
      type: 'checkbox',
      checked: autostart,
      click: (item) => {
        app.setLoginItemSettings({ openAtLogin: item.checked, args: ['--hidden'] });
        tray.setContextMenu(buildTrayMenu());
      },
    },
    { label: 'Открыть папку с данными', click: () => shell.openPath(app.getPath('userData')) },
    { label: `Версия ${app.getVersion()}`, enabled: false },
    { type: 'separator' },
    { label: 'Выход', click: () => { quitting = true; app.quit(); } },
  ]);
}

function createTray() {
  tray = new Tray(nativeImage.createFromPath(TRAY_ICON));
  tray.setToolTip('Donate Goal');
  tray.setContextMenu(buildTrayMenu());
  tray.on('click', showWindow);
  tray.on('double-click', showWindow);
}

app.on('before-quit', () => {
  quitting = true;
  srv?.flush();
});

// Приложение живёт в трее, даже когда окна закрыты
app.on('window-all-closed', () => {});
