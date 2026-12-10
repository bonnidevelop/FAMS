import app from './app';
import { env } from './config/env';

const port = Number(env.PORT) || 5000;

app.listen(port, () => {
  console.log(`FAMS Backend listening on http://localhost:${port}`);
});
