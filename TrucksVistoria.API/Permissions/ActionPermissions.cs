namespace TrucksVistoria.API.Permissions;

public static class ActionPermissions
{
    private const string Prefix = "action:";

    public static readonly IReadOnlyDictionary<string, string[]> Actions =
        new Dictionary<string, string[]>
        {
            ["nova"] = new[] { "criar" },
            ["admin"] = new[] { "ler" },
            ["dados"] = new[] { "ler", "excluir" },
            ["meta"] = new[] { "ler", "excluir" },
            ["historico"] = new[] { "ler" },
            ["checkcar"] = new[] { "criar", "ler" },
            ["ajuda"] = new[] { "ler" }
        };

    public static IEnumerable<string> Keys =>
        Actions.SelectMany(module => module.Value.Select(action => $"{module.Key}.{action}"));

    public static string StorageKey(string key) => Prefix + key;

    public static bool IsValid(string key) => Keys.Contains(key, StringComparer.Ordinal);

    public static bool IsAvailableForRole(string role, string key)
    {
        var module = key.Split('.')[0];
        return role switch
        {
            "admin" => IsValid(key),
            "gestor" => IsValid(key) && module is not ("meta" or "historico"),
            "funcionario" => IsValid(key) && module is not ("admin" or "dados"),
            _ => false
        };
    }

    public static Dictionary<string, bool> Resolve(
        string role,
        IReadOnlyDictionary<string, bool> modules,
        IReadOnlyDictionary<string, bool> roleOverrides,
        IReadOnlyDictionary<string, bool> userOverrides)
    {
        var result = new Dictionary<string, bool>();
        foreach (var key in Keys)
        {
            var module = key.Split('.')[0];
            var allowed = role == "admin" || (IsAvailableForRole(role, key)
                && modules.TryGetValue(module, out var moduleEnabled) && moduleEnabled);
            var enabled = role == "admin" || !key.EndsWith(".excluir", StringComparison.Ordinal);
            if (role != "admin" && roleOverrides.TryGetValue(StorageKey(key), out var roleValue))
                enabled = roleValue;
            if (role != "admin" && userOverrides.TryGetValue(StorageKey(key), out var userValue))
                enabled = userValue;
            result[key] = allowed && enabled;
        }

        return result;
    }

    public static Dictionary<string, bool> ExtractOverrides(IReadOnlyDictionary<string, bool> values) =>
        Keys.Where(key => values.ContainsKey(StorageKey(key)))
            .ToDictionary(key => key, key => values[StorageKey(key)]);
}
