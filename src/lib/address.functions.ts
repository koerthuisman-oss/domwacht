import { searchAddresses } from "#lib/geocode.server";
import type { Address } from "#lib/types";
import { createServerFn } from "@tanstack/react-start";
// oxlint-disable-next-line import/no-namespace
import * as v from "valibot";

/** what someone typed in the search box. pdok wants something to go on, and not a whole page */
const query = v.pipe(v.string(), v.trim(), v.minLength(2), v.maxLength(100));

// through the worker like every other source, so the browser only ever talks to domwacht
export const fetchAddresses = createServerFn({ method: "GET" })
  .validator((input: unknown) => v.parse(query, input))
  .handler(({ data }): Promise<Array<Address>> => searchAddresses(data));
