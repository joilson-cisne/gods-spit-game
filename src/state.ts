import { Store, browserKV } from './logic/storage';

export const store = new Store(browserKV());
