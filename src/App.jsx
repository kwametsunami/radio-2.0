import "../src/styles/styles.scss";

import { Route, Routes } from "react-router-dom";
import { lazy, Suspense } from "react";
import { v4 as uuidv4 } from "uuid";
import Search from "./components/Search";
import NotFound from "./components/NotFound";

const DiscoveryPreview = import.meta.env.DEV
  ? lazy(() => import("./components/DiscoveryPreview"))
  : null;

const App = () => {
  const browserKey = () => {
    const anonKey = uuidv4();
    return anonKey;
  };

  return (
    <div className="App">
      <Routes>
        {DiscoveryPreview && (
          <Route
            path="/dev/discover"
            element={
              <Suspense fallback={<p>Loading discovery...</p>}>
                <DiscoveryPreview />
              </Suspense>
            }
          />
        )}
        <Route path="/" element={<Search anonKey={browserKey()} />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
};

export default App;
