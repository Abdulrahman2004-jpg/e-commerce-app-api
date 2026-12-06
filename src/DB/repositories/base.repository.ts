import {
  CreateOptions,
  HydratedDocument,
  Model,
  PopulateOptions,
  ProjectionType,
  QueryFilter,
  QueryOptions,
  Types,
  UpdateQuery,
} from 'mongoose';

function normalizePopulate<TDocument>(
  populate: NonNullable<QueryOptions<TDocument>['populate']>,
): PopulateOptions | (string | PopulateOptions)[] {
  if (typeof populate === 'string') {
    return { path: populate };
  }

  if (Array.isArray(populate)) {
    const populateItems = populate as (string | PopulateOptions)[];
    return populateItems.map((item) =>
      typeof item === 'string' ? { path: item } : item,
    );
  }

  return populate;
}

export abstract class BaseRepository<TDocument> {
  constructor(protected readonly model: Model<TDocument>) {}

  async create(
    data: Partial<TDocument>,
    options?: CreateOptions,
  ): Promise<HydratedDocument<TDocument>> {
    const document = new this.model(data) as HydratedDocument<TDocument>;
    return document.save(options) as Promise<HydratedDocument<TDocument>>;
  }

  async findById({
    id,
    projection,
    options,
  }: {
    id: Types.ObjectId;
    projection?: ProjectionType<TDocument>;
    options?: QueryOptions<TDocument>;
  }): Promise<HydratedDocument<TDocument> | null> {
    const query = this.model
      .findById(id, projection, options)
      .skip(options?.skip ?? 0)
      .limit(options?.limit ?? 0);

    if (options?.populate) {
      query.populate(normalizePopulate<TDocument>(options.populate));
    }

    return query;
  }

  async findOne({
    filter,
    projection,
    options,
  }: {
    filter: QueryFilter<TDocument>;
    projection?: ProjectionType<TDocument>;
    options?: QueryOptions<TDocument>;
  }): Promise<HydratedDocument<TDocument> | null> {
    return this.model.findOne(filter, projection, options);
  }

  async findByIdAndUpdate({
    id,
    updateData,
    projection,
    options,
  }: {
    id: Types.ObjectId;
    updateData: UpdateQuery<TDocument>;
    projection?: ProjectionType<TDocument>;
    options?: QueryOptions<TDocument>;
  }): Promise<HydratedDocument<TDocument> | null> {
    return this.model.findByIdAndUpdate(id, updateData, {
      projection,
      new: true,
      runValidators: true,
      ...options,
    });
  }

  async findOneAndUpdate({
    filter,
    updateData,
    projection,
    options,
  }: {
    filter: QueryFilter<TDocument>;
    updateData: UpdateQuery<TDocument>;
    projection?: ProjectionType<TDocument>;
    options?: QueryOptions<TDocument>;
  }): Promise<HydratedDocument<TDocument> | null> {
    return this.model.findOneAndUpdate(filter, updateData, {
      projection,
      new: true,
      runValidators: true,
      ...options,
    });
  }

  async findOneAndDelete({
    filter,
    options,
  }: {
    filter: QueryFilter<TDocument>;
    options?: QueryOptions<TDocument>;
  }): Promise<HydratedDocument<TDocument> | null> {
    return this.model.findOneAndDelete(filter, options);
  }

  async find({
    filter,
    projection,
    options,
  }: {
    filter: QueryFilter<TDocument>;
    projection?: ProjectionType<TDocument>;
    options?: QueryOptions<TDocument>;
  }): Promise<HydratedDocument<TDocument>[]> {
    const query = this.model
      .find(filter, projection, options)
      .skip(options?.skip ?? 0)
      .limit(options?.limit ?? 0);

    if (options?.populate) {
      query.populate(normalizePopulate<TDocument>(options.populate));
    }

    return query;
  }

  async paginate({
    page = 1,
    limit = 10,
    search,
    populate,
    sort,
  }: {
    page?: number;
    limit?: number;
    search?: QueryFilter<TDocument>;
    populate?: PopulateOptions | PopulateOptions[];
    sort?: Record<string, 1 | -1>;
  }) {
    page = Math.max(1, Math.floor(Number.isFinite(page) ? page : 1));
    limit = Math.max(1, Math.floor(Number.isFinite(limit) ? limit : 10));

    const skip = (page - 1) * limit;

    const dataQuery = this.model
      .find(search ?? {})
      .limit(limit)
      .skip(skip)
      .sort(sort);

    if (populate) {
      dataQuery.populate(populate);
    }

    const [data, totalDoc] = await Promise.all([
      dataQuery.exec(),
      this.model.countDocuments(search ?? {}),
    ]);

    return {
      meta: {
        currentPage: page,
        totalPages: Math.ceil(totalDoc / limit),
        totalDoc,
        limit,
      },
      data,
    };
  }
}
