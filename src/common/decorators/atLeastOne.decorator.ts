import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';

export function AtLeastOne(
  requireFields: string[],
  validationOptions?: ValidationOptions,
) {
  return function (constructor: abstract new (...args: never[]) => object) {
    registerDecorator({
      target: constructor,
      propertyName: '',
      options: validationOptions,
      constraints: requireFields,
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          return requireFields.some((field) => {
            const fieldValue = (args.object as Record<string, unknown>)[field];

            return (
              fieldValue !== undefined &&
              fieldValue !== null &&
              fieldValue !== ''
            );
          });
        },

        defaultMessage() {
          return `At least one of these fields is required: ${requireFields.join(', ')}`;
        },
      },
    });
  };
}
