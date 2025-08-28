"""
This script simplifies the event timeline by:

1. Loading the nodes and edges.
2. Normalizing characters for comparison.
3. Filtering to only include events featuring the top 10 most frequent characters.
4. Removing non-top-10 characters from those events.
5. Identifying and merging connected sequences of events involving the same characters.
6. Rebuilding the edge list to reflect the merged node structure.
7. Adding a 'Characters' column to edges showing the union of involved characters.
"""

import pandas as pd
import networkx as nx
import os
from collections import Counter

os.chdir(os.path.dirname(__file__))

nodes_df = pd.read_csv("../dataset/Dark_GD_Contest_Events_fix.csv")
edges_df = pd.read_csv("../dataset/Dark_GD_Contest_Edges.csv")

# Normalize character names


def normalize_characters(char_str):
    if pd.isna(char_str):
        return ""
    chars = [c.strip().lower() for c in char_str.split(",")]
    return ", ".join(sorted(set(chars)))


nodes_df["Characters"] = nodes_df["Characters"].apply(normalize_characters)
nodes_df["Parsed_Date"] = pd.to_datetime(nodes_df["Date"], format="%d-%m-%Y")

# Get top 10 characters by frequency
char_counter = Counter()
for charlist in nodes_df["Characters"]:
    for char in charlist.split(", "):
        if char:
            char_counter[char] += 1

top_10_chars = set([char for char, _ in char_counter.most_common(10)])


# Filter nodes to keep only those involving top 10 characters
def has_top10_character(charlist):
    return any(char in top_10_chars for char in charlist.split(", "))


nodes_df = nodes_df[nodes_df["Characters"].apply(has_top10_character)].copy()


# Keep only top 10 characters per event
def keep_only_top10(charlist):
    kept = [char for char in charlist.split(", ") if char in top_10_chars]
    return ", ".join(sorted(set(kept)))


nodes_df["Characters"] = nodes_df["Characters"].apply(keep_only_top10)

# Filter edges to only between remaining nodes
filtered_ids = set(nodes_df["ID"])
edges_df = edges_df[
    edges_df["Source"].isin(filtered_ids) & edges_df["Target"].isin(filtered_ids)
].copy()

# Build event graph
G = nx.DiGraph()
for _, row in edges_df.iterrows():
    G.add_edge(row["Source"], row["Target"], edge_id=row["ID"])
G.add_nodes_from(nodes_df["ID"].tolist())

# Group connected events with same characters
char_lookup = nodes_df.set_index("ID")["Characters"].to_dict()
visited = set()
merge_groups = []


def dfs_merge_group(start_node, char_signature):
    stack = [start_node]
    group = []
    while stack:
        node = stack.pop()
        if node in visited or char_lookup.get(node, "") != char_signature:
            continue
        visited.add(node)
        group.append(node)
        for neighbor in G.successors(node):
            if char_lookup.get(neighbor, "") == char_signature:
                stack.append(neighbor)
    return group


for node_id in nodes_df["ID"]:
    if node_id not in visited:
        char_sig = char_lookup.get(node_id, "")
        group = dfs_merge_group(node_id, char_sig)
        if len(group) > 1:
            merge_groups.append(sorted(group))

# Merge event groups


def merge_booleans(df, col, ids):
    return df[df["ID"].isin(ids)][col].any()


def merge_descriptions(df, ids):
    return " ".join(df[df["ID"].isin(ids)]["Description"].dropna().tolist()).strip()


merged_nodes = []
merged_node_id_map = {}
new_node_id = 10000

for group in merge_groups:
    group_df = nodes_df[nodes_df["ID"].isin(group)]
    merged_nodes.append(
        {
            "ID": new_node_id,
            "World": group_df["World"].iloc[0],
            "Date": group_df["Parsed_Date"].min().strftime("%d-%m-%Y"),
            "Important Trigger": merge_booleans(group_df, "Important Trigger", group),
            "Death": merge_booleans(group_df, "Death", group),
            "Description": merge_descriptions(group_df, group),
            "Characters": group_df["Characters"].iloc[0],
        }
    )
    for old_id in group:
        merged_node_id_map[old_id] = new_node_id
    new_node_id += 1

# Add unmerged nodes
unmerged_ids = set(nodes_df["ID"]) - set(sum(merge_groups, []))
for _, row in nodes_df[nodes_df["ID"].isin(unmerged_ids)].iterrows():
    merged_nodes.append(
        {
            "ID": row["ID"],
            "World": row["World"],
            "Date": row["Parsed_Date"].strftime("%d-%m-%Y"),
            "Important Trigger": row["Important Trigger"],
            "Death": row["Death"],
            "Description": row["Description"],
            "Characters": row["Characters"],
        }
    )
    merged_node_id_map[row["ID"]] = row["ID"]

final_nodes_df = pd.DataFrame(merged_nodes)

# Assign cluster based on world and year


def assign_cluster(row):
    world = row["World"]
    year = pd.to_datetime(row["Date"], format="%d-%m-%Y").year

    if world == "Origin (End)":
        return 12

    time_buckets = [
        (1880, 1900, 0),  # Jonas
        (1910, 1930, 2),
        (1940, 1960, 4),
        (1970, 2000, 6),
        (2010, 2030, 8),
        (2040, 2060, 10),
    ]

    for start, end, jonas_cluster_id in time_buckets:
        if start <= year <= end:
            if world == "Jonas":
                return jonas_cluster_id
            elif world == "Martha":
                return jonas_cluster_id + 1
            else:
                break  # Unknown world not expected

    return -1  # Fallback: unclassified


# Apply clustering
final_nodes_df["Cluster_ID"] = final_nodes_df.apply(assign_cluster, axis=1)


final_nodes_df.to_csv("Cleaned_Events.csv", index=False)

# Rebuild and clean edges


def remap_edge(row):
    src = merged_node_id_map.get(row["Source"])
    tgt = merged_node_id_map.get(row["Target"])
    return pd.Series([src, tgt])


edges_df_cleaned = edges_df.copy()
edges_df_cleaned[["Source", "Target"]] = edges_df_cleaned.apply(remap_edge, axis=1)
edges_df_cleaned = edges_df_cleaned.dropna(subset=["Source", "Target"])
edges_df_cleaned = edges_df_cleaned[
    edges_df_cleaned["Source"] != edges_df_cleaned["Target"]
]
edges_df_cleaned = edges_df_cleaned.drop_duplicates(subset=["Source", "Target", "Type"])
edges_df_cleaned["Source"] = edges_df_cleaned["Source"].astype(int)
edges_df_cleaned["Target"] = edges_df_cleaned["Target"].astype(int)

# Add character union column to edges
char_lookup_final = final_nodes_df.set_index("ID")["Characters"].to_dict()


def combine_characters(row):
    src_chars = set(char_lookup_final.get(row["Source"], "").split(", "))
    tgt_chars = set(char_lookup_final.get(row["Target"], "").split(", "))
    combined = sorted(src_chars.union(tgt_chars))
    return ", ".join(combined)


edges_df_cleaned["Characters"] = edges_df_cleaned.apply(combine_characters, axis=1)
edges_df_cleaned.to_csv("Cleaned_Edges.csv", index=False)
