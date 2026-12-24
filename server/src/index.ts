import { app } from './app';

app.listen(process.env.PORT ?? 3000, ({ hostname, port }) => {
  console.log(`Streamly API running at ${hostname}:${port}`);
});