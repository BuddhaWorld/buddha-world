import path from 'node:path';
import {choirMiddleware} from './choir-store.mjs';
import {choirAdminMiddleware} from './choir-admin.mjs';
export function localChoirPlugin(){
  const directory=path.resolve(process.env.CHOIR_STORE_DIR??'.local-data/choir');
  const configure=server=>{server.middlewares.use(choirAdminMiddleware(directory));server.middlewares.use(choirMiddleware(directory));};
  return {name:'local-choir-library',configureServer:configure,configurePreviewServer:configure};
}
