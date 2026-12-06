import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Response<T> {
  message: string;
  data: T;
}

@Injectable()
export class ResponseInterceptor implements NestInterceptor<
  unknown,
  Response<unknown>
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler<unknown>,
  ): Observable<Response<unknown>> {
    const responseStream = next.handle();
    return responseStream.pipe(
      map((data: unknown): Response<unknown> => ({ message: 'done', data })),
    );
  }
}
