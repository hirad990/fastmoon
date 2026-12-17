import { Account, Avatars, Client, Functions } from "appwrite";

export const APPWRITE_ENDPOINT = "https://fra.cloud.appwrite.io/v1";
export const APPWRITE_PROJECT_ID = "6b22554a00367a8a5173";
export const APPWRITE_FUNCTION_ID = "fastmoon-api";

export const appwriteClient = new Client()
  .setEndpoint(APPWRITE_ENDPOINT)
  .setProject(APPWRITE_PROJECT_ID);

export const account = new Account(appwriteClient);
export const avatars = new Avatars(appwriteClient);
export const functions = new Functions(appwriteClient);
