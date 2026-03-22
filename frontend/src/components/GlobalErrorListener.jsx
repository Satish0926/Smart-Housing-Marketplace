import { useEffect, useState } from "react";

function GlobalErrorListener({ children }) {
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    function handleError(event) {
      const message = event?.error?.message || event?.message || "Unexpected UI error.";
      setErrorMessage(message);
    }

    function handleRejection(event) {
      const message =
        event?.reason?.message ||
        (typeof event?.reason === "string" ? event.reason : "") ||
        "Unexpected async error.";
      setErrorMessage(message);
    }

    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    return () => {
      window.removeEventListener("error", handleError);
      window.removeEventListener("unhandledrejection", handleRejection);
    };
  }, []);

  return (
    <>
      {children}
      {errorMessage ? (
        <div className="fixed inset-x-0 bottom-4 z-[200] mx-auto flex w-full max-w-3xl justify-center px-4">
          <div className="panel w-full px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-semibold text-textMain">{errorMessage}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn-secondary px-4 py-2"
                  onClick={() => setErrorMessage("")}
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default GlobalErrorListener;
