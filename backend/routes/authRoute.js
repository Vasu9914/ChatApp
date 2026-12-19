import express from 'express'
import { SignUp, Login } from '../controllers/authController.js';


const AuthRouter = express.Router();

AuthRouter.post("/signup", SignUp);
AuthRouter.post("/login", Login);

export default AuthRouter;