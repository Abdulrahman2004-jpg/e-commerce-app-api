import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateBrandDTO {
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  slogan: string;
}
