import { Children } from "react";
import "./FadeIn.css";

const FadeIn = ({
  children,
  className = "",
  transitionDuration = 400,
  delay = 50,
  visible = true,
}) => {
  return (
    <div className={className}>
      {Children.map(children, (child, index) =>
        child == null ? null : (
          <div
            className={`fade-in-item ${visible ? "visible" : "hidden"}`}
            style={{
              animationDuration: `${transitionDuration}ms`,
              animationDelay: `${index * delay}ms`,
            }}
          >
            {child}
          </div>
        ),
      )}
    </div>
  );
};

export default FadeIn;
