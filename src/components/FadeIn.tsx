import { Children, type ReactNode } from "react";
import "./FadeIn.css";

type FadeInProps = {
  children: ReactNode;
  className?: string;
  transitionDuration?: number;
  delay?: number;
  visible?: boolean;
};

const FadeIn = ({
  children,
  className = "",
  transitionDuration = 400,
  delay = 50,
  visible = true,
}: FadeInProps) => {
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
