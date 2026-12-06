# E-Commerce Backend API

A production-style RESTful API for managing an e-commerce platform, built with NestJS. Designed to go beyond basic CRUD — with a clear modular structure, secure authentication, transactional order handling, and real payment integration.

## Overview

This API powers the core operations of an online store: user authentication, product catalog management, cart, coupons, and order processing with payments — built with scalability, security, and data consistency in mind.

## Features

### Authentication & Authorization
- Sign up / Sign in
- Email confirmation via OTP
- Forgot & reset password / update password
- Access token & refresh token flow
- Refresh token endpoint
- Logout from a single device or all devices (token revocation via Redis)
- Role-based access control (User / Admin)

### Users
- Get profile
- Upload profile picture
- Upload multiple files / product images
- File validation with Multer

### Catalog Management
- Categories & Sub-categories CRUD
- Brands CRUD, linked to categories
- Soft delete & hard delete
- Pagination

### Products
- Create products with main image and sub-images
- Update product info
- Product placement / status handling
- Wishlist

### Cart
- Add to cart / get cart / update quantity / remove item / clear cart

### Coupons
- Create, update, soft/hard delete
- Apply coupon to order
- Prevent duplicate coupon usage per user

### Orders & Payments
- Create order from cart with stock validation
- MongoDB transactions to keep order, stock, and coupon updates consistent
- Cash payment
- Stripe checkout integration + webhook for payment status updates
- Refund order

## Tech Stack

| Category | Technology |
|---|---|
| Framework | NestJS, TypeScript |
| Database | MongoDB, Mongoose |
| Caching / Sessions | Redis (caching, OTP, revoked tokens) |
| File Storage | AWS S3 |
| Payments | Stripe |
| Auth | JWT (access & refresh tokens) |
| File Uploads | Multer |

### Redis deployment

The current Redis provider creates a single-node client from `REDIS_URL`; Redis
Cluster is not supported. OTP verification uses one atomic Lua script across
multiple Redis keys, and the current key format does not guarantee a shared
Cluster hash slot. Against Redis Cluster, the script can fail with `CROSSSLOT`;
authentication fails closed, but OTP verification is unavailable. Use a
standalone Redis instance until Cluster-aware keying and deployment
configuration are implemented.

## Architecture Highlights

- **Repository pattern** for clean separation between business logic and database access
- **Global validation pipe** for consistent request validation
- **Global response interceptor** for standardized API responses
- **MongoDB transactions** for safe, atomic multi-document updates (orders, stock, coupons)

## Getting Started

### Prerequisites
- Node.js (v18+ recommended)
- MongoDB instance
- Redis instance
- AWS S3 bucket & credentials
- Stripe account & API keys

### Installation

```bash
git clone <repo-url>
cd <repo-folder>
npm install
```

### Environment Variables

Create a `.env` file in the root directory:

```env
PORT=3000

# Database
DB_URI=

# JWT
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
ACCESS_TOKEN_EXPIRES_IN=
REFRESH_TOKEN_EXPIRES_IN=

# Redis
REDIS_URL=

# AWS S3
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_REGION=
AWS_BUCKET_NAME=

# Stripe
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

# Email (OTP)
EMAIL_HOST=
EMAIL_PORT=
EMAIL_USER=
EMAIL_PASSWORD=
```

### Run the app

```bash
# development
npm run start:dev

# production
npm run start:prod
```

## API Endpoints

### Auth
| Method | Endpoint |
|---|---|
| POST | `/auth/signup` |
| POST | `/auth/signin` |
| POST | `/auth/refreshToken` |
| POST | `/auth/logOut` |
| POST | `/auth/logOut?flag=all` |
| POST | `/auth/updatePassword` |
| POST | `/auth/confirm` |
| POST | `/auth/resendEmail` |
| POST | `/auth/forgotPassword` |
| POST | `/auth/resetPassword` |

### Users
| Method | Endpoint |
|---|---|
| GET | `/users/getUsers` |
| GET | `/users/getProfile` |
| POST | `/users/upload/profilePic` |
| POST | `/users/upload/files` |
| POST | `/users/upload/productPics` |

### Categories
| Method | Endpoint |
|---|---|
| POST | `/category/createCategory` |
| GET | `/category` |
| GET | `/category/:id/brands` |
| PATCH | `/category/updateCategory/:id` |
| PATCH | `/category/:categoryId/addBrand/:brandId` |
| PATCH | `/category/:categoryId/removeBrand/:brandId` |
| DELETE | `/category/softDelete/:id` |
| DELETE | `/category/hardDelete/:id` |

### Sub-Categories
| Method | Endpoint |
|---|---|
| POST | `/subCategory/createSubCategory/:id` |
| GET | `/subCategory` |
| PATCH | `/subCategory/updateSubCategory/:id` |
| DELETE | `/subCategory/softDelete/:id` |
| DELETE | `/subCategory/hardDelete/:id` |

### Brands
| Method | Endpoint |
|---|---|
| POST | `/brand/createBrand` |
| GET | `/brand` |
| PATCH | `/brand/updateBrand/:id` |
| PATCH | `/brand/updateBrandLogo/:id` |
| DELETE | `/brand/softDelete/:id` |
| DELETE | `/brand/hardDelete/:id` |

### Products
| Method | Endpoint |
|---|---|
| POST | `/product/createProduct` |
| PATCH | `/product/updateProductInfo/:id` |
| PATCH | `/product/placementProduct/:id` |
| PATCH | `/product/addToWishList/:id` |

### Cart
| Method | Endpoint |
|---|---|
| POST | `/cart/addToCart` |
| GET | `/cart` |
| PATCH | `/cart/updateQuantity` |
| DELETE | `/cart/removeFromCart/:id` |
| DELETE | `/cart` |

### Coupons
| Method | Endpoint |
|---|---|
| POST | `/coupon/createCoupon` |
| GET | `/coupon` |
| PATCH | `/coupon/updateCoupon/:id` |
| DELETE | `/coupon/hardDeleteCoupon/:id` |
| DELETE | `/coupon/softDeleteCoupon/:id` |

### Orders
| Method | Endpoint |
|---|---|
| POST | `/order/createOrder` |
| POST | `/order/payWithStripe/:id` |
| POST | `/order/refund/:id` |
| POST | `/order/webhook` |

## Project Structure

```
src/
├── auth/           # Authentication & authorization
├── users/          # User profile & file uploads
├── categories/      # Category & sub-category management
├── brands/         # Brand management
├── products/        # Product management
├── cart/           # Cart operations
├── coupons/        # Coupon management
├── orders/          # Order processing & transactions
├── payments/        # Stripe integration
├── common/          # Guards, interceptors, pipes, decorators
└── main.ts
```

## Author

Developed by Abd Elrahman Abd Elbar.
