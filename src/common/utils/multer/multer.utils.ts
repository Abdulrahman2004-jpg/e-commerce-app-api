import multer, { FileFilterCallback } from 'multer';
import { MimeTypesEnum } from './../../enum/multer.enum';
import { StorageEnum } from 'src/common/enum/multer.enum';
import type { Request } from 'express';
import { BadGatewayException } from '@nestjs/common';
import { tmpdir } from 'node:os';

export const multerCloud = ({
  storageType = StorageEnum.memory,
  fileType = MimeTypesEnum.images,
}: {
  storageType?: StorageEnum;
  fileType?: string[];
}) => {
  const storage =
    storageType == StorageEnum.memory
      ? multer.memoryStorage()
      : multer.diskStorage({
          destination: tmpdir(),
          filename(req, file, callback) {
            callback(null, Date.now() + file.originalname);
          },
        });

  const fileFilter = (
    req: Request,
    file: Express.Multer.File,
    callback: FileFilterCallback,
  ) => {
    if (!fileType.includes(file.mimetype)) {
      return callback(new BadGatewayException('invalid field type'));
    }
    return callback(null, true);
  };

  return {
    storage,
    fileFilter,
  };
};
