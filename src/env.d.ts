/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    extensionAuth?: {
      userId: string;
      tokenId: string;
    };
  }
}
