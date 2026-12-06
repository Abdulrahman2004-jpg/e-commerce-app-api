import UserRepository from '../../DB/repositories/user.repository';
import { S3Service } from 'src/common/services/s3.service';
import { Injectable } from '@nestjs/common';

@Injectable()
export class UserService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly s3Service: S3Service,
  ) {}

  getAllUsers() {
    return this.userRepo.find({ filter: {} });
  }

  uploadProfilePic({
    userId,
    picture,
  }: {
    userId: string;
    picture: Express.Multer.File;
  }) {
    return this.s3Service.uploadFile({
      file: picture,
      path: `users/${userId}/profilePic`,
    });
  }

  uploadFiles({
    userId,
    files,
  }: {
    userId: string;
    files: Express.Multer.File[];
  }) {
    return this.s3Service.uploadFiles({
      files,
      path: `users/${userId}/attachments`,
    });
  }

  uploadProductImages({
    userId,
    files,
  }: {
    userId: string;
    files: {
      productImage: Express.Multer.File[];
      productSubImages?: Express.Multer.File[];
    };
  }) {
    const subImages = files.productSubImages || [];
    return this.s3Service.uploadFiles({
      files: [...files.productImage, ...subImages],
      path: `users/${userId}/products`,
    });
  }
}
