using Microsoft.AspNetCore.SignalR;
using RoastAndCraftStore.Data;
using RoastAndCraftStore.Models.Entities;

namespace RoastAndCraftStore.Hubs;

public class ChatHub : Hub
{
    private readonly MockDatabase _db;

    public ChatHub(MockDatabase db)
    {
        _db = db;
    }

    public async Task JoinRoom(string room)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, room);
    }

    public async Task SendMessage(string room, string senderName, string senderRole, string text, string? orderNumber)
    {
        if (string.IsNullOrWhiteSpace(text)) return;

        ChatMessage savedMsg;
        lock (_db.SyncLock)
        {
            string? orderSummary = null;
            if (!string.IsNullOrWhiteSpace(orderNumber))
            {
                var order = _db.Orders.FirstOrDefault(o => o.OrderNumber == orderNumber);
                if (order != null)
                {
                    orderSummary = $"{order.OrderNumber} • {order.Status} • {order.TotalAmount:N0} ₽ ({string.Join(", ", order.Items.Select(i => $"{i.ProductName} ×{i.Quantity}"))})";
                }
            }

            savedMsg = new ChatMessage
            {
                Id = _db.GetNextChatId(),
                Room = room,
                SenderName = string.IsNullOrWhiteSpace(senderName) ? "Гость" : senderName,
                SenderRole = senderRole,
                Text = text.Trim(),
                AttachedOrderNumber = orderNumber,
                AttachedOrderSummary = orderSummary,
                SentAt = DateTime.Now
            };
            _db.ChatMessages.Add(savedMsg);
        }

        await Clients.Group(room).SendAsync("ReceiveMessage", new
        {
            id = savedMsg.Id,
            room = savedMsg.Room,
            senderName = savedMsg.SenderName,
            senderRole = savedMsg.SenderRole,
            text = savedMsg.Text,
            attachedOrderNumber = savedMsg.AttachedOrderNumber,
            attachedOrderSummary = savedMsg.AttachedOrderSummary,
            sentAt = savedMsg.SentAt.ToString("HH:mm")
        });
    }
}
