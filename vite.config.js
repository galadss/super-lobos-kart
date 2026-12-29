import {defineConfig} from 'vite';
import {lobbyHandler} from './api/lobby.js';

export default defineConfig({
  plugins:[{
    name:'local-lobby',
    configureServer(server) {
      server.middlewares.use('/api/lobby',lobbyHandler({local:true}));
    }
  }]
});
