import fs from 'node:fs';
import { CLIENT_JS } from '../src/client.mjs';

fs.writeFileSync('assets/client.js', CLIENT_JS, 'utf8');

let ui = fs.readFileSync('src/ui.mjs', 'utf8');
const styleMatch = ui.match(/<style>([\s\S]*?)<\/style>/);
if (!styleMatch) throw new Error('No <style> block found');
fs.writeFileSync('assets/styles.css', styleMatch[1].trim() + '\n', 'utf8');

ui = ui.replace("import { CLIENT_JS } from './client.mjs';\r\n", '');
ui = ui.replace("import { CLIENT_JS } from './client.mjs';\n", '');
ui = ui.replace(/<style>[\s\S]*?<\/style>/, '<link rel="stylesheet" href="/assets/styles.css">');
ui = ui.replace('<script>${CLIENT_JS}</script>', '<script src="/assets/client.js" defer></script>');
fs.writeFileSync('src/ui.mjs', ui, 'utf8');
fs.unlinkSync('src/client.mjs');

console.log('Extracted cleanly:', {
  clientJs: fs.statSync('assets/client.js').size,
  stylesCss: fs.statSync('assets/styles.css').size,
  uiMjs: fs.statSync('src/ui.mjs').size,
});
