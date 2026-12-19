import { connect } from "./db.js";
import { createApp } from "./app.js";
const app = createApp();
await connect();
app.listen(process.env.PORT || 5000, () => console.log("SplitMate API ready"));
