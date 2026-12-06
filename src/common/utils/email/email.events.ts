import { EventEmitter } from 'node:events';
import { EventEnum } from './event.enum';

export const eventEmitter = new EventEmitter();

eventEmitter.on(EventEnum.confirmEmail, (fun: () => Promise<void>) => {
  void fun().catch((error: unknown) => {
    console.error('email confirmation task failed:', error);
  });
});
