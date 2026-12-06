import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { User } from '../models/user.model';
import { BaseRepository } from './base.repository';

@Injectable()
class UserRepository extends BaseRepository<User> {
  constructor(
    @InjectModel(User.name) protected readonly userModel: Model<User>,
  ) {
    super(userModel);
  }

  async checkUser(email: string) {
    return this.model.findOne({ email });
  }
}

export default UserRepository;
