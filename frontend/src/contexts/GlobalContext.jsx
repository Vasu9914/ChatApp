import { createContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

export const GlobalContext = createContext();

const GlobalContextProvider = ({ children }) => {
  const backendUrl = import.meta.env.VITE_BACKEND_URL;
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const navigate = useNavigate();

  // keep localStorage in sync with token
  useEffect(() => {
    if (token) {
      localStorage.setItem("token", token);
    } else {
      localStorage.removeItem("token");
    }
  }, [token]);

  // redirect only once on mount or when token changes
  useEffect(() => {
    if (!token) {
      navigate("/login");
    } 
  }, [token, navigate]);

  const value = {
    backendUrl,
    token,
    setToken,
    navigate,
  };

  return (
    <GlobalContext.Provider value={value}>{children}</GlobalContext.Provider>
  );
};

export default GlobalContextProvider;
