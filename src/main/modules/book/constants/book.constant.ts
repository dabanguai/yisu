import * as path from 'node:path';
import { app } from 'electron';

export const BOOK_CONSTANT = {
  COVER_SERVER_PATH: path.join(app.getPath('userData'), 'covers'),
  CACHE_PATH: path.join(app.getPath('userData'), 'cache'),
};
