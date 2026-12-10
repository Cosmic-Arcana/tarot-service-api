import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateSpreadDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1_000)
  question: string;
}
