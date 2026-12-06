import {
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

@ValidatorConstraint({ name: 'customText', async: false })
export class DateValidator implements ValidatorConstraintInterface {
  validate(value: string, args: ValidationArguments) {
    const obj = args.object as Record<string, unknown>;
    const { startDate: startDateValue, expireDate: expireDateValue } = obj;
    if (
      (typeof startDateValue !== 'string' &&
        !(startDateValue instanceof Date)) ||
      (typeof expireDateValue !== 'string' &&
        !(expireDateValue instanceof Date))
    ) {
      return false;
    }

    const startDate = new Date(startDateValue);
    const expireDate = new Date(expireDateValue);
    const now = new Date();

    return startDate >= now && startDate < expireDate;
  }

  defaultMessage() {
    return `startDate must grater than or equal now and less than expireDate`;
  }
}
