import { ApiProperty } from "@nestjs/swagger";
import { IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class CreateLocationTypeDto {
  @ApiProperty({ example: "Pudełko" })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name: string;

  @ApiProperty({ required: false, example: "box" })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  icon?: string;
}
