import {
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { Types } from 'mongoose';

@ValidatorConstraint({ name: 'validateIds', async: false })
export class ValidateIds implements ValidatorConstraintInterface {
  validate(value: string[]) {
    return (
      value.filter((id) => Types.ObjectId.isValid(id)).length == value.length
    );
  }
  defaultMessage(): string {
    return 'some of IDs are not valid';
  }
}
