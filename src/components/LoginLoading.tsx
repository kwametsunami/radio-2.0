import PropagateLoader from "react-spinners/PropagateLoader";

type LoginLoadingProps = {
  usersName?: string | null;
};

const LoginLoading = ({ usersName }: LoginLoadingProps) => {
  return (
    <div className="loginLoading">
      <div className="musicNotes">
        <div className="note musicA">
          <div className="musicUp"></div>
          <div className="musicSide musicLong"></div>
        </div>
        <div className="note musicB">
          <div className="musicUp"></div>
        </div>
        <div className="note musicC">
          <div className="musicUp"></div>
          <div className="musicSide"></div>
        </div>
        <div className="note musicD">
          <div className="musicUp"></div>
          <div className="musicSide"></div>
          <div className="musicSide musicDown"></div>
        </div>
      </div>
      <div className="loginLoadingText">
        <h2 className="loginGreeting">
          Welcome back{usersName}! Loading your preferences
        </h2>
        <PropagateLoader
          color="#EDD060"
          aria-label="Loading Spinner"
          data-testid="loader"
        />
      </div>
    </div>
  );
};

export default LoginLoading;
