import { IsEmail, IsNumber } from 'class-validator';

export class ConfirmEmailDTO {
  @IsEmail()
  email: string;

  @IsNumber()
  code: number;
}
