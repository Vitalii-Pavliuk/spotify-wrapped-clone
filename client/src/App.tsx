import { useEffect, useState } from "react";
import getUser, { type User } from "./api.ts";
import LoginPage from "./pages/LoginPage.tsx";
import HistoryPage from "./pages/HistoryPage.tsx";


type UserState =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "error" }
  | { status: "ready"; user: User };

function App() {
  const [state, setState] = useState<UserState>({ status: "loading" });

  useEffect(() => {
    getUser()
      .then((user) => {
        if (user === null) {
          setState({ status: "guest" });
        } else {
          setState({ status: "ready", user });
        }
      })
      .catch((error) => {
        console.error(error);
        setState({ status: "error" });
      });
  }, []);

  if (state.status === "loading") return <p>Loading</p>;
  if (state.status === "guest") return <LoginPage />;
  if (state.status === "error")
    return <p>Something wrong</p>;

  return(
    <>
     <p>{state.user.displayName}</p>
     <HistoryPage/>
     
     </>
  );
}

export default App;
