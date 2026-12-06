import {
  PipeTransform,
  Injectable,
  HttpException,
  HttpStatus,
} from '@nestjs/common';

@Injectable()
export class CustomValidationPipe implements PipeTransform<unknown> {
  transform(value: unknown): unknown {
    const credentials = value as {
      password?: unknown;
      cPassword?: unknown;
    };
    if (credentials.password !== credentials.cPassword) {
      throw new HttpException(
        'password and cPasswords must be matched',
        HttpStatus.FORBIDDEN,
      );
    }
    return value;
  }
}
