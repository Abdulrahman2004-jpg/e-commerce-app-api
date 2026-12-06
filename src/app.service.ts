import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return 'Hello World!';
  }

  getMessage(): string {
    return 'hiiii user';
  }

  sendMessage(data: unknown): { message: string; data: unknown } {
    return { message: 'done', data };
  }
}
