// Staging-only entry point: all history/accounts are ephemeral and distinct from production.
import {createApp} from './index.js';
const port=Number(process.env.PORT||3000);
createApp().listen(port,'0.0.0.0',()=>console.log('AutoBattlerWIP staging listening on '+port));
