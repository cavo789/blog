---
slug: docker-adminer-pgadmin-phpmyadmin
title: Using Adminer, pgadmin or phpmyadmin to access your Docker database container
date: 2023-12-27
description: Use Adminer, pgadmin, or phpmyadmin to access your Docker database container. Get the simple command-line instructions for MySQL, MariaDB, and PostgreSQL.
authors: [christophe]
image: /img/v2/database_admin.webp
mainTag: database
tags:
  - database
  - docker
language: en
review_date: 2026-07-30
updates:
  - date: 2026-12-27
    note: "The sample output now shows MySQL 8.4, as in the Joomla article."
---
![Using Adminer, pgadmin or phpmyadmin to access your Docker database container](/img/v2/database_admin.webp)

<TLDR>
This article shows how to attach a database web UI to an existing Dockerized MySQL/MariaDB/PostgreSQL container in one command, using `docker inspect` (piped through `jq`) to find the container's network name, then `docker run --network <net> --link <container>:db -p <port>:<port> adminer` (or `phpmyadmin`) to browse tables and records without adding anything to the original `compose.yaml`.
</TLDR>

You've a dockerized application and one of its containers is a MariaDB, MySQL or PostgreSQL service — think of the ones started in <Link to="/blog/docker-wordpress">Quickly install WordPress in just three commands</Link> or <Link to="/blog/docker-joomla-right-to-the-point">Start Joomla with Docker in just a few clicks</Link>.

Your need is to start a web database management interface like [Adminer](https://hub.docker.com/_/adminer/), [pgadmin](https://hub.docker.com/r/dpage/pgadmin4/) or [phpmyadmin](https://hub.docker.com/_/phpmyadmin) and be able to access your tables and your records.

This can be done in just one command line instruction.

<!-- truncate -->

## One command, your database in a browser

<Vars
  network="joomla_default"
  db_container="joomla-joomladb-1"
  port_adminer="8088"
  port_phpmyadmin="8089"
  labels={{ network: "Docker network", db_container: "Database container", port_adminer: "Adminer port", port_phpmyadmin: "phpMyAdmin port" }}
/>

<Terminal typewriter>
$ docker run -d --rm --name adminer --network %%network=joomla_default%% --link %%db_container=joomla-joomladb-1%%:db -p %%port_adminer=8088%%:8080 adminer
</Terminal>

Surf to `http://127.0.0.1:`<Var name="port_adminer">8088</Var> and your database is right there:

<BrowserWindow url="http://127.0.0.1:%%port_adminer=8088%%">
  ![adminer](./images/adminer.webp)
</BrowserWindow>

Tables, records, structure, SQL console — and nothing was added to your `compose.yaml`, nothing was installed on your machine. When you're done, the container removes itself thanks to `--rm`.

Only two values in that command are yours: the **name of the container** holding the database, and the **name of the network** it runs on. Both are one command away.

## Find your container and its network

We'll use `docker container list` to get the list of containers; we just want the image name and the container name.

**For illustration purpose**, here is the output on my machine right now:

<Terminal typewriter source="./files/terminal-1.txt" />

For our example, we want to connect to the MySQL 8.x <Var name="db_container">joomla-joomladb-1</Var> container.

The second thing to determine is the name of the network used by that container. We'll use `docker inspect` here (read my article <Link to="/blog/docker-inspect">Docker inspect - Retrieve network's information</Link>).

<Terminal typewriter>
$ docker inspect %%db_container=joomla-joomladb-1%% | jq -r '.[0].NetworkSettings.Networks'
</Terminal>

```json
{
  # highlight-next-line
  "joomla_default": {
    "IPAMConfig": null,
    "Links": null,
    "Aliases": [
      "joomla-joomladb-1",
      "joomladb",
      "8bd385bf14c4"
    ],
    [ ... ]
  }
}
```

The name of the network used by <Var name="db_container">joomla-joomladb-1</Var> is thus <Var name="network">joomla_default</Var> as you can see in the returned JSON string.

## Run Adminer

Written as a template, the Adminer command is:

<Terminal typewriter>
$ {`docker run -d --rm --name adminer --network <network_name> --link <container-name>:db -p 8088:8080 adminer`}
</Terminal>

The flag `--network` should thus be set to the name of the used network and `--link` is a two part value, the name of the container to connect followed by `:db`.

<AlertBox variant="info" title="Use your own port using the `-p` flag">
In the example, we'll make adminer available on port <Var name="port_adminer">8088</Var>. Don't hesitate to use any other free ones.

</AlertBox>

On the Adminer login screen:

- `System`: select the used database service,
- `Server`: should be set to the name of the database service inside your Docker container,
- `Username`: has to be initialized to the name of the database user,
- `Password`: associated password,
- `Database`: can stay empty to get all, initialize it to the name of the database to open otherwise.

To retrieve the name of the server, it's the name of the service as defined in your `compose.yaml` file but you can retrieve it also using this command: `docker inspect` <Var name="db_container">joomla-joomladb-1</Var> `| grep com.docker.compose.service`. Just replace <Var name="db_container">joomla-joomladb-1</Var> by the name of your container.

<AlertBox variant="info" title="Using parametrized hyperlink">
If you already know some of these values, you can provide them in a link, like `http://127.0.0.1:`<Var name="port_adminer">8088</Var>`?server=joomladb&username=root&db=joomla_db`.

</AlertBox>

## Run pgadmin

<AlertBox variant="info" title="pgadmin is only for PostgreSQL databases" />

## Run phpmyadmin

For phpmyadmin, the command line to start is something like

<Terminal typewriter>
$ {`docker run -d --rm --name phpmyadmin --network <network_name> --link <container-name>:db -p 8089:80 phpmyadmin`}
</Terminal>

and thus, with values from our example,

<Terminal typewriter>
$ docker run -d --rm --name phpmyadmin --network %%network=joomla_default%%  --link %%db_container=joomla-joomladb-1%%:db -p %%port_phpmyadmin=8089%%:80 phpmyadmin
</Terminal>

To open phpmyadmin, start your browser and navigate to `http://127.0.0.1:`<Var name="port_phpmyadmin">8089</Var> since we have defined that port here.

<BrowserWindow url="http://127.0.0.1:%%port_phpmyadmin=8089%%">
  ![phpmyadmin](./images/phpmyadmin.webp)
</BrowserWindow>

<BrowserWindow url="http://127.0.0.1:%%port_phpmyadmin=8089%%">
  ![List of databases](./images/phpmyadmin_databases.webp)
</BrowserWindow>

## Conclusion

The thing worth remembering is that you don't have to plan for this. Your `compose.yaml` doesn't need an `adminer` service "just in case": the day you need to look at the data, you attach a UI to the network with one `docker run`, and it disappears when you stop it.

The only prerequisite is knowing the network name, and <Link to="/blog/docker-inspect">Docker inspect - Retrieve network's information</Link> covers that command in more depth. For a full application to try this on, see <Link to="/blog/docker-joomla">Create your Joomla website using Docker</Link>.
