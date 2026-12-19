import express from 'express'
import { SignUp, Login, GoogleLogin, LinkGoogle } from '../controllers/authController.js';
import { userAuth } from '../middleware/userAuth.js';


const AuthRouter = express.Router();

AuthRouter.post("/signup", SignUp);
AuthRouter.post("/login", Login);
AuthRouter.post("/google", GoogleLogin);
AuthRouter.post("/link-google", userAuth, LinkGoogle);

export default AuthRouter;
