export const exampleRubric = {
  title: "Habit Tracker API",
  assignmentInstructions: "Build an API that records daily habits. Show how input is validated and how a caller can verify the response to invalid input.",
  criteria: [
    { name: "Input validation", description: "Check that habit names are nonblank and invalid input produces a clear client error." },
    { name: "Verification evidence", description: "Supply a test or reproducible request demonstrating rejection of an invalid habit name." },
  ],
};

export const exampleSubmission = {
  projectName: "Daily Habit Log",
  summary: "This API accepts habit names. I included the request handler and claim the browser form also rejects blank names.",
  codeExcerpt: `app.post("/habits", (req, res) => {
  const name = req.body?.name;
  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ error: "Name is required" });
  }
  return res.status(201).json({ name: name.trim() });
});`,
};
