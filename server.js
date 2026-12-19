// Запуск без приложения: npm start
import { startServer } from './lib/app.js';

const app = await startServer();
console.log('\n  Donate Goal запущен');
console.log(`  Панель настроек:  ${app.panelUrl}`);
console.log(`  Оверлей для OBS:  ${app.overlayUrl}\n`);

const stop = () => { app.flush(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
